"""GPU renderer. Shared by the preview and the exporter so they match.

How a frame is made:
  1. Each visible layer (bottom to top) is drawn into its own offscreen image
     (a "render target": a texture on the GPU we can draw into, then read).
  2. The layer's effects run as passes over that image.
  3. It is stacked onto everything below it ("composite").
  4. Global effects run over the full stack, then a last pass converts to
     8-bit for display or encoding.
Intermediate images use 16-bit floats so glows can go brighter than white
and gradients don't band.
"""
from __future__ import annotations

import math

import moderngl
import numpy as np

from .. import SHADER_DIR
from .. import palette as palettes
from ..melt import progress as melt_progress
from ..mods import modulate
from ..params import hex_to_rgb
from ..raster import overlay_line_offset, overlay_pixels, photo_pixels
from ..schema import BLEND_MODES, EFFECTS, generators
from ..timing import LoopTiming

BLEND_INDEX = {key: i for i, (key, _label) in enumerate(BLEND_MODES)}
# Effects that are just "one shader, params straight in as uniforms".
SIMPLE_EFFECTS = {"color", "invert", "hue_cycle", "mirror", "displace", "rgb_split", "glitch",
                  "strobe", "slice", "grain", "vignette", "light_leak", "mist", "bokeh", "topo",
                  "shake", "dust"}
# Simple effects that also read a blurred copy of their input: key -> param with the blur %
NEEDS_SOFT = {"topo": "smooth"}


class Target:
    def __init__(self, ctx: moderngl.Context, size: tuple[int, int], dtype: str):
        self.size = size
        self.tex = ctx.texture(size, 4, dtype=dtype)
        self.tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
        self.tex.repeat_x = self.tex.repeat_y = False
        self.fbo = ctx.framebuffer(color_attachments=[self.tex])

    def release(self):
        self.fbo.release()
        self.tex.release()


class Engine:
    def __init__(self):
        self.ctx = moderngl.create_standalone_context(require=330)
        self.renderer = self.ctx.info.get("GL_RENDERER", "?")
        self._quad = self.ctx.buffer(np.array([-1, -1, 1, -1, -1, 1, 1, 1], "f4").tobytes())
        self._vert = (SHADER_DIR / "core/quad.vert").read_text()
        self._progs: dict[str, tuple] = {}
        self._targets: dict[str, Target] = {}
        self._uploads: dict[tuple, tuple] = {}
        self._feedback: dict[tuple, dict] = {}
        self._time: dict = {}
        self._frame = 0.0
        self._frames = 1
        self.errors: dict[str, str] = {}   # layer id / "global" -> message for the UI

    # ------------------------------------------------------------ plumbing --

    def _program(self, name: str, frag_src: str | None = None):
        if name not in self._progs:
            if frag_src is None:
                frag_src = (SHADER_DIR / f"{name}.frag").read_text()
            prog = self.ctx.program(vertex_shader=self._vert, fragment_shader=frag_src)
            vao = self.ctx.vertex_array(prog, [(self._quad, "2f", "in_pos")])
            self._progs[name] = (prog, vao)
        return self._progs[name]

    def _shared(self) -> str:
        return ((SHADER_DIR / "core/header.glsl").read_text()
                + (SHADER_DIR / "core/common.glsl").read_text())

    def _generator_program(self, key: str):
        name = f"gen:{key}"
        if name not in self._progs:
            src = (self._shared() + "\n#line 1\n" + generators()[key].source
                   + (SHADER_DIR / "core/generator_epilogue.glsl").read_text())
            self._program(name, src)
        return self._progs[name]

    def _effect_program(self, key: str):
        name = f"fx:{key}"
        if name not in self._progs:
            src = self._shared() + "\n#line 1\n" + (SHADER_DIR / f"effects/{key}.frag").read_text()
            self._program(name, src)
        return self._progs[name]

    def _fx(self, key: str, dst: "Target", uniforms: dict, textures: dict):
        self._draw("", dst, {**self._time, **uniforms}, textures, prog=self._effect_program(key))

    def target(self, tag: str, size: tuple[int, int], dtype: str = "f2") -> Target:
        t = self._targets.get(tag)
        if t is None or t.size != size or t.tex.dtype != dtype:
            if t is not None:
                t.release()
            t = self._targets[tag] = Target(self.ctx, size, dtype)
        return t

    def _draw(self, prog_name: str, dst: Target, uniforms: dict | None = None,
              textures: dict | None = None, prog=None):
        prog, vao = prog or self._program(prog_name)
        dst.fbo.use()
        for unit, (name, tex) in enumerate((textures or {}).items()):
            tex.use(unit)
            if name in prog:
                prog[name].value = unit
        for k, v in (uniforms or {}).items():
            if k in prog:
                prog[k].value = v
        vao.render(moderngl.TRIANGLE_STRIP)

    def _upload(self, slot: tuple, key, array: np.ndarray) -> moderngl.Texture:
        """Send pixels to the GPU, skipping the copy if this slot already holds `key`."""
        cached = self._uploads.get(slot)
        h, w, c = array.shape
        if cached and cached[0] == key:
            return cached[1]
        if cached and cached[1].size == (w, h) and cached[1].components == c:
            tex = cached[1]
            tex.write(np.ascontiguousarray(array).tobytes(), alignment=1)
        else:
            if cached:
                cached[1].release()
            tex = self.ctx.texture((w, h), c, np.ascontiguousarray(array).tobytes(), alignment=1)
            tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
            tex.repeat_x = tex.repeat_y = False
        self._uploads[slot] = (key, tex)
        return tex

    def read_rgb(self, final: Target) -> bytes:
        return final.fbo.read(components=3, alignment=1)

    # -------------------------------------------------------------- frame ---

    def render(self, project: dict, frame: float, size: tuple[int, int], aspect: str,
               feeds, timing: LoopTiming, audio: dict | None = None, track=None) -> Target:
        """`audio` is this moment's analysis values (bass, mid, ...) for
        audio-reactive modulators, or None. `track` is (Features, track seconds
        where this loop pass starts, loop seconds) for track-paced effects."""
        project = modulate(project, frame, timing, audio)
        self._track = track
        W, H = size
        self._scene = (project, frame, aspect, timing)
        self._mask_cache = {}
        self._frame, self._frames = frame, timing.frames
        self._time = {"u_resolution": (float(W), float(H)), "u_phase": timing.phase(frame),
                      "u_beats": float(timing.beats), "u_beat": timing.beat_position(frame),
                      "u_frame": float(int(frame) % timing.frames)}
        acc = [self.target("acc0", size), self.target("acc1", size)]
        acc[0].fbo.clear(0.0, 0.0, 0.0, 1.0)
        cur = 0
        for layer in project["layers"]:
            if not layer["visible"]:
                continue
            try:
                rt = self._render_layer(layer, frame, size, aspect, feeds, timing)
                if rt is None:
                    continue
                rt = self._effects(layer["effects"], rt, size, owner=layer["id"])
            except moderngl.Error as e:
                self.errors[layer["id"]] = str(e).strip()
                continue
            self.errors.pop(layer["id"], None)
            self._draw("core/composite", acc[1 - cur],
                       {"opacity": layer["layer"]["opacity"],
                        "mode": BLEND_INDEX.get(layer["layer"]["blend"], 0)},
                       {"dst": acc[cur].tex, "src": rt.tex})
            cur = 1 - cur
        try:
            out = self._effects(project["global_effects"], acc[cur], size, owner="global")
            self.errors.pop("global", None)
        except moderngl.Error as e:
            self.errors["global"] = str(e).strip()
            out = acc[cur]
        final = self.target("final", size, "f1")
        self._draw("core/output", final, textures={"tex": out.tex})
        return final

    def _render_layer(self, layer, frame, size, aspect, feeds, timing, dst_tag="layer",
                      box=False) -> Target | None:
        W, H = size
        p = layer["params"]
        dst = self.target(dst_tag, size)
        kind = layer["type"]
        if kind == "generator":
            gen = generators().get(p["shader"])
            if gen is None:
                return None
            prog = self._generator_program(gen.key)
            uniforms = {**self._time, "u_key_black": 1.0 if p["transparent"] else 0.0}
            values = dict(p["shader_params"][gen.key])
            colors = palettes.resolve(p)
            if colors:   # palette from the style pack or an image replaces the manual colors
                color_keys = [q.key for q in gen.section.params if q.kind == "color"]
                values.update(zip(color_keys, palettes.assign(colors, len(color_keys))))
            for param in gen.section.params:
                v = values[param.key]
                uniforms[f"p_{param.key}"] = hex_to_rgb(v) if param.kind == "color" else float(v)
            self._draw("", dst, uniforms, prog=prog)
            return dst

        if kind == "footage":
            frames = feeds.frames(layer, frame, timing) if feeds else None
            if not frames:
                return None
            (key_a, arr_a, _), *rest = frames
            tex_a = self._upload((layer["id"], "a"), key_a, arr_a)
            tex_b, mix_b = tex_a, 0.0
            if rest:
                key_b, arr_b, mix_b = rest[0]
                tex_b = self._upload((layer["id"], "b"), key_b, arr_b)
            fr = layer["framing"][aspect]
            self._draw("core/footage", dst, {
                "mix_b": float(mix_b), "src_aspect": arr_a.shape[1] / arr_a.shape[0],
                "out_aspect": W / H, "zoom": fr["zoom"], "pan": (fr["pan_x"], fr["pan_y"]),
            }, {"tex_a": tex_a, "tex_b": tex_b})
            return dst

        if kind == "photo":
            if not p["source"]:
                return None
            max_side = 4096 if max(W, H) > 1200 else 1600
            arr = photo_pixels(p["source"], max_side)
            if arr is None:
                return None
            tex = self._upload((layer["id"], "photo"), (p["source"], max_side), arr)
            zoom, pan = photo_motion(p, layer["framing"][aspect], timing, frame)
            self._draw("core/footage", dst, {
                "mix_b": 0.0, "src_aspect": arr.shape[1] / arr.shape[0], "out_aspect": W / H,
                "zoom": zoom, "pan": pan}, {"tex_a": tex, "tex_b": tex})
            return dst

        if kind == "overlay":
            scale, opacity, dx, dy, rot = overlay_motion(p, timing, frame)
            short = min(W, H)
            base_w = p["size"] * short
            headroom = 1.0 + 0.25 * p["anim_amount"] if p["animation"] in ("pulse", "breathe") else 1.0
            arr = overlay_pixels(p, int(base_w * headroom))
            if arr is None:
                return None
            content_key = tuple(p[k] for k in ("mode", "source", "text", "font", "color")) + (arr.shape,)
            tex = self._upload((layer["id"], "overlay"), content_key, arr)
            w_px = base_w * scale
            h_px = w_px * arr.shape[0] / arr.shape[1]
            angle = math.radians(p["rotation"] + rot)
            line_px = 0.0
            if p["anchor"] == "line":
                line_px = overlay_line_offset(p, int(base_w * headroom)) * h_px
            self._draw("core/overlay", dst, {
                "resolution": (float(W), float(H)),
                "center_px": (W / 2 + (p["x"] + dx) * W / 2 - line_px * math.sin(angle),
                              H / 2 + (p["y"] + dy) * H / 2 + line_px * math.cos(angle)),
                "size_px": (w_px, h_px), "rotation": angle,
                "opacity": opacity, "box": 1.0 if box else 0.0,
            }, {"tex": tex})
            return dst
        return None

    # ------------------------------------------------------------ effects ---

    def _effects(self, effects: list, src: Target, size, owner: str) -> Target:
        cur = src
        H = size[1]

        def scratch():
            name = "fxB" if cur is self._targets.get("fxA") else "fxA"
            return self.target(name, size)

        for e in effects:
            if not e["enabled"]:
                continue
            kind = e["type"]
            section = EFFECTS[kind]
            if kind in SIMPLE_EFFECTS:
                out = scratch()
                uniforms = {}
                for q in section.params:
                    if q.kind == "color":
                        uniforms[q.key] = hex_to_rgb(e[q.key])
                    elif q.kind in ("float", "int", "bool", "choice"):
                        uniforms[q.key] = float(e[q.key])
                textures = {"tex": cur.tex}
                if kind in NEEDS_SOFT:
                    soft = self.target("fx_soft", size)
                    if not self._blur(cur, e[NEEDS_SOFT[kind]] / 100 * H * 0.5, soft):
                        soft = cur
                    textures["soft"] = soft.tex
                self._fx(kind, out, uniforms, textures)
            elif kind == "palette":
                colors = palettes.resolve(e)
                if not colors:
                    continue
                out = scratch()
                prog, _ = self._effect_program("palette")
                if "pal" in prog:
                    prog["pal"].value = [hex_to_rgb(c) for c in colors]
                self._fx("palette", out, {k: float(e[k]) for k in
                                          ("amount", "spread", "offset", "cycles")}, {"tex": cur.tex})
            elif kind == "blur":
                out = scratch()
                if not self._blur(cur, e["radius"] / 100 * H * 0.5, out):
                    continue
            elif kind == "glow":
                ext = self.target("glow_extract", size)
                self._fx("glow_extract", ext, {"threshold": e["threshold"]}, {"tex": cur.tex})
                glow = self.target("glow_blur", size)
                if not self._blur(ext, e["radius"] / 100 * H * 0.5, glow):
                    glow = ext
                out = scratch()
                self._fx("glow_combine", out,
                         {"intensity": e["intensity"], "tint": hex_to_rgb(e["tint"])},
                         {"tex": cur.tex, "glow": glow.tex})
            elif kind == "feedback":
                out = self._feedback_pass(e, cur, size, (owner, e["id"]))
            elif kind == "melt":
                _, frame, _, timing = self._scene
                soft = self.target("melt_soft", size)
                if not self._blur(cur, H * 0.004, soft):
                    soft = cur
                out = scratch()
                uniforms = {k: float(e[k]) for k in ("reach", "scale", "turbulence", "drip",
                                                     "seed", "smudge")}
                uniforms["amount"] = melt_progress(e, timing, frame, self._track)
                self._fx("melt", out, uniforms, {"tex": cur.tex, "soft": soft.tex})
            elif kind == "logo_space":
                near, far = self._logo_masks(size, e["halo"])
                if near is None:
                    continue                      # no visible logo/text layers
                soft = cur
                if e["soften"] > 0:
                    soft = self.target("logo_soft", size)
                    if not self._blur(cur, H * 0.012, soft):
                        soft = cur
                out = scratch()
                uniforms = {k: float(e[k]) for k in ("wrap", "ripple", "ripple_cycles", "clear",
                                                     "soften", "breathe", "rim")}
                uniforms["rim_color"] = hex_to_rgb(e["rim_color"])
                self._fx("logo_space", out, uniforms, {"tex": cur.tex, "mask_near": near.tex,
                                                       "mask_far": far.tex, "soft": soft.tex})
            else:
                continue
            cur = out
        return cur

    def _logo_masks(self, size, halo: float):
        """Soft masks of where the logos sit this frame: `near` hugs the
        logo, `far` spreads out by `halo` % of the height. Drawn at quarter
        size (they're blurry anyway) and shared by all effects this frame."""
        if halo in self._mask_cache:
            return self._mask_cache[halo]
        project, frame, aspect, timing = self._scene
        small = (max(16, size[0] // 4), max(16, size[1] // 4))
        overlays = [l for l in project["layers"] if l["visible"] and l["type"] == "overlay"]
        if not overlays:
            self._mask_cache[halo] = (None, None)
            return None, None
        if "base" not in self._mask_cache:
            acc = [self.target("logo_acc0", small), self.target("logo_acc1", small)]
            acc[0].fbo.clear(0.0, 0.0, 0.0, 0.0)
            cur = 0
            for layer in overlays:   # the logos' actual shapes (letters, marks)
                rt = self._render_layer(layer, frame, small, aspect, None, timing,
                                        dst_tag="logo_draw")
                if rt is None:
                    continue
                self._draw("core/composite", acc[1 - cur], {"opacity": 1.0, "mode": 0},
                           {"dst": acc[cur].tex, "src": rt.tex})
                cur = 1 - cur
            self._mask_cache["base"] = acc[cur]
        base = self._mask_cache["base"]
        sigma_far = halo / 100 * small[1] * 0.5
        near = self.target(f"logo_near:{halo}", small)
        far = self.target(f"logo_far:{halo}", small)
        tmp = self.target("logo_tmp", small)
        for dst, sigma, reach in ((near, max(0.8, sigma_far * 0.35), 0.9), (far, sigma_far, 0.7)):
            if not self._blur(base, sigma, tmp):
                self._draw("core/copy", tmp, textures={"tex": base.tex})
            # Blurring thin lettering leaves a faint cloud; scale it so its
            # peak is solid, which turns it into a halo hugging the word's shape.
            alpha = np.frombuffer(tmp.fbo.read(components=4, dtype="f2"), np.float16)[3::4]
            peak = float(alpha.max()) if alpha.size else 0.0
            self._draw("core/mask_gain", dst, {"gain": 1.0 / (max(peak, 1e-3) * reach)},
                       {"tex": tmp.tex})
        self._mask_cache[halo] = (near, far)
        return near, far

    def _feedback_pass(self, e: dict, cur: Target, size, key) -> Target:
        """Trails need the previous output. Each feedback effect keeps two
        private images and swaps them every frame. Settings are per 1/30 s so
        trails look the same at the preview's lower frame rate."""
        st = self._feedback.get(key)
        N = self._frames
        delta = None
        if st and st["size"] == size:
            delta = (self._frame - st["frame"]) % N
            if delta > 3:
                delta = None             # jumped (scrub / new export): start fresh
        names = (f"fb:{key[0]}:{key[1]}:0", f"fb:{key[0]}:{key[1]}:1")
        if delta is None:
            st = {"size": size, "flip": 0}
            prev = self.target(names[0], size)
            self._draw("core/copy", prev, textures={"tex": cur.tex})
            delta = 1.0
        prev = self.target(names[st["flip"]], size)
        out = self.target(names[1 - st["flip"]], size)
        self._fx("feedback", out, {
            "decay": e["decay"] ** delta, "zoom": e["zoom"] * delta,
            "rotate": e["rotate"] * delta, "hue_drift": e["hue_drift"] * delta,
            "mode": float(e["mode"])}, {"tex": cur.tex, "prev": prev.tex})
        st["flip"] = 1 - st["flip"]
        st["frame"] = self._frame
        self._feedback[key] = st
        return out

    def _blur(self, src: Target, sigma: float, dst: Target) -> bool:
        """Gaussian blur src into dst. Big blurs are done on a shrunken copy
        (halving the size halves the needed radius), which is far cheaper and
        looks the same."""
        if sigma < 0.3:
            return False
        cur, size, level = src, src.size, 0
        while sigma > 4.0 and min(size) > 16:
            size = (max(1, size[0] // 2), max(1, size[1] // 2))
            level += 1
            down = self.target(f"blur_down{level}", size)
            self._draw("core/copy", down, textures={"tex": cur.tex})
            cur, sigma = down, sigma / 2
        tmp = self.target(f"blur_h{level}", size)
        self._fx("blur", tmp, {"step_uv": (1 / size[0], 0.0), "sigma": sigma}, {"tex": cur.tex})
        last = dst if level == 0 else self.target(f"blur_v{level}", size)
        self._fx("blur", last, {"step_uv": (0.0, 1 / size[1]), "sigma": sigma}, {"tex": tmp.tex})
        if level:
            self._draw("core/copy", dst, textures={"tex": last.tex})
        return True


def overlay_motion(p: dict, timing: LoopTiming, frame: float):
    """Logo animation -> (scale, opacity, dx, dy, rotation_deg). All of it is
    driven by beats/bars/loop phase so it loops cleanly."""
    beat = timing.beat_position(frame)
    bf, bar, ph = beat % 1.0, (beat / 4.0) % 1.0, timing.phase(frame)
    amt = p["anim_amount"]
    scale, opacity, dx, dy, rot = 1.0, 1.0, 0.0, 0.0, 0.0
    anim = p["animation"]
    if anim == "pulse":
        scale = 1 + 0.25 * amt * math.exp(-bf * 6)
    elif anim == "breathe":
        k = 0.5 - 0.5 * math.cos(2 * math.pi * bar)
        scale = 1 + 0.12 * amt * k
        opacity = 1 - 0.5 * amt * (1 - k)
    elif anim == "drift":
        a = 2 * math.pi * ph
        dx, dy = 0.08 * amt * math.cos(a), 0.05 * amt * math.sin(2 * a)
        rot = 4 * amt * math.sin(a)
    elif anim == "flicker":
        opacity = 1 - amt * (1 - math.exp(-bf * 10))
    return scale, opacity, dx, dy, rot


def photo_motion(p: dict, framing: dict, timing: LoopTiming, frame: float):
    """Slow camera move on a still -> (zoom, (pan_x, pan_y)). Built from
    whole cycles per loop, so it's seamless. Pan/orbit add a little zoom to
    make room to move."""
    a = p["motion_amount"]
    theta = 2 * math.pi * timing.phase(frame) * p["motion_cycles"]
    zoom, px, py = framing["zoom"], framing["pan_x"], framing["pan_y"]
    if p["motion"] == "zoom":
        zoom *= 1 + 0.25 * a * (0.5 - 0.5 * math.cos(theta))
    elif p["motion"] == "pan":
        zoom *= 1 + 0.2 * a
        px += 0.9 * math.sin(theta) * min(1.0, a * 2)
    elif p["motion"] == "orbit":
        zoom *= 1 + 0.2 * a
        px += 0.8 * math.cos(theta) * min(1.0, a * 2)
        py += 0.8 * math.sin(theta) * min(1.0, a * 2)
    clamp = lambda v: max(-1.0, min(1.0, v))
    return zoom, (clamp(px), clamp(py))


def feedback_warmup(project: dict, frames: int) -> int:
    """Frames to pre-roll before export so trails at frame 0 already carry
    the end of the loop (otherwise the first frames would lack trails and
    the loop would visibly reset)."""
    decays = [e["decay"] for l in project["layers"] if l["visible"] for e in l["effects"]
              if e["type"] == "feedback" and e["enabled"]]
    decays += [e["decay"] for e in project["global_effects"]
               if e["type"] == "feedback" and e["enabled"]]
    if not decays:
        return 0
    return min(frames, math.ceil(math.log(1 / 512) / math.log(max(decays))))

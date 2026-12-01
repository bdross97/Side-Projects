"""What exists: output formats, effects, layer types, generator shaders.

Nothing here touches OpenGL, so the UI, the project model and the exporter
can all share it.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache

from . import SHADER_DIR
from .packs import palette_options
from .params import Param, Section


# ---------------------------------------------------------------- formats ---

@dataclass(frozen=True)
class Format:
    key: str
    label: str
    width: int
    height: int
    aspect: str   # framing is stored per aspect, so 1080p and 4K share it

    @property
    def size(self) -> tuple[int, int]:
        return (self.width, self.height)


FORMATS = {f.key: f for f in [
    Format("1080p", "16:9  1920x1080  (LED / YouTube)", 1920, 1080, "16:9"),
    Format("4k", "16:9  3840x2160  (LED / VFX)", 3840, 2160, "16:9"),
    Format("reels", "9:16  1080x1920  (Reels / Stories)", 1080, 1920, "9:16"),
    Format("portrait", "4:5  1080x1350  (Feed)", 1080, 1350, "4:5"),
    Format("square", "1:1  1080x1080  (Feed)", 1080, 1080, "1:1"),
]}
ASPECTS = ("16:9", "9:16", "4:5", "1:1")

PACKS = (("meridian", "meridian"), ("techoma", "The TECHOMA"))


# ---------------------------------------------------------------- effects ---
# Spatial sizes are a percentage of frame height so the low-res preview
# matches the full-res export.

RATE_CHOICES = ((0.25, "Every 4 beats"), (0.5, "Every 2 beats"), (1.0, "Every beat"),
                (2.0, "2 per beat"), (4.0, "4 per beat"))


def palette_params(manual: bool = True, default_source: str = "pack") -> list[Param]:
    """Palette picker shared by generators and the Palette effect."""
    sources = ((("manual", "My colors (below)"),) if manual else ()) + \
        (("pack", "Style pack palette"), ("image", "From an image"))
    return [
        Param("palette_source", "Colors from", "choice", default_source, options=sources,
              randomize=False),
        Param("palette_name", "Palette", "choice", "moss", options=palette_options()),
        Param("palette_image", "Image", "file", "", randomize=False,
              file_filter="Images (*.jpg *.jpeg *.png *.heic *.tif *.tiff *.webp)",
              help="The main colors are pulled out of this picture."),
        Param("palette_variation", "Variation", "int", 0, 0, 6, 1, modulate=False,
              help="0 = dark to light as extracted, 1 = flipped, 2+ = shuffled arrangements."),
    ]


EFFECTS: dict[str, Section] = {s.key: s for s in [
    Section("color", "Color", toggle=True, params=[
        Param("exposure", "Exposure (stops)", "float", 0.0, -3, 3, 0.05),
        Param("contrast", "Contrast", "float", 1.0, 0.2, 2.5, 0.01),
        Param("saturation", "Saturation", "float", 1.0, 0, 2.5, 0.01),
        Param("temperature", "Warm / cool", "float", 0.0, -1, 1, 0.01,
              help="Positive warms (amber), negative cools (blue)."),
        Param("tint", "Green / magenta", "float", 0.0, -1, 1, 0.01),
        Param("hue", "Hue shift (deg)", "float", 0.0, -180, 180, 1),
    ]),
    Section("palette", "Palette map", toggle=True, params=palette_params(manual=False) + [
        Param("amount", "Amount", "float", 1.0, 0, 1, 0.01),
        Param("spread", "Contrast", "float", 1.2, 0.2, 3, 0.01),
        Param("offset", "Offset", "float", 0.0, -1, 1, 0.01),
        Param("cycles", "Color cycles per loop", "int", 0, 0, 8, 1,
              help="Slides the image through the palette and back, in time with the loop."),
    ]),
    Section("hue_cycle", "Hue shift / cycle", toggle=True, params=[
        Param("offset", "Shift (deg)", "float", 0.0, -180, 180, 1),
        Param("cycles", "Full rainbow turns per loop", "int", 1, -4, 4, 1),
    ]),
    Section("invert", "Invert", toggle=True, params=[
        Param("amount", "Amount", "float", 1.0, 0, 1, 0.01,
              help="1 = full negative. In-between values give a washed, inverted mix."),
    ]),
    Section("blur", "Blur", toggle=True, params=[
        Param("radius", "Radius (% of height)", "float", 1.0, 0, 10, 0.05),
    ]),
    Section("glow", "Glow / bloom", toggle=True, params=[
        Param("threshold", "Threshold", "float", 0.6, 0, 1, 0.01,
              help="Only pixels brighter than this glow."),
        Param("radius", "Spread (% of height)", "float", 4.0, 0.2, 20, 0.1),
        Param("intensity", "Intensity", "float", 1.0, 0, 4, 0.01),
        Param("tint", "Glow color", "color", "#ffffff"),
    ]),
    Section("feedback", "Trails / feedback", toggle=True, params=[
        Param("decay", "Trail length", "float", 0.85, 0.3, 0.97, 0.005),
        Param("zoom", "Zoom per frame (%)", "float", 0.6, -3, 3, 0.05,
              help="Positive = trails rush outward (tunnel feel), negative = pull inward."),
        Param("rotate", "Rotate per frame (deg)", "float", 0.0, -3, 3, 0.05),
        Param("hue_drift", "Hue drift per frame (deg)", "float", 0.0, -10, 10, 0.1),
        Param("mode", "Mix", "choice", 0.0, options=((0.0, "Lighten"), (1.0, "Add (glowy)"),
                                                     (2.0, "Behind only"))),
    ]),
    Section("mirror", "Mirror / kaleidoscope", toggle=True, params=[
        Param("mode", "Mode", "choice", 3.0, options=((0.0, "Mirror left-right"),
              (1.0, "Mirror top-bottom"), (2.0, "Four-way"), (3.0, "Kaleidoscope"))),
        Param("segments", "Kaleidoscope segments", "int", 6, 2, 16, 1),
        Param("cycles", "Turns per loop", "int", 0, -4, 4, 1),
        Param("zoom", "Zoom", "float", 1.0, 0.3, 3, 0.01),
    ]),
    Section("displace", "Displacement", toggle=True, params=[
        Param("amount", "Amount (% of height)", "float", 2.0, 0, 15, 0.05),
        Param("scale", "Ripple size", "float", 2.0, 0.3, 10, 0.05,
              help="Higher = smaller, busier warps."),
        Param("cycles", "Flow cycles per loop", "int", 1, 1, 4, 1),
        Param("pulse", "Kick on beat", "float", 0.0, 0, 1, 0.01),
    ]),
    Section("rgb_split", "RGB split", toggle=True, params=[
        Param("amount", "Amount (% of height)", "float", 0.5, 0, 5, 0.01),
        Param("angle", "Angle (deg)", "float", 0.0, -180, 180, 1),
        Param("pulse", "Kick on beat", "float", 0.5, 0, 1, 0.01),
    ]),
    Section("glitch", "Glitch", toggle=True, params=[
        Param("amount", "Amount", "float", 0.4, 0, 1, 0.01),
        Param("rate", "Re-glitch", "choice", 1.0, options=RATE_CHOICES),
        Param("block", "Block size (% of height)", "float", 4.0, 0.5, 20, 0.1),
        Param("shift", "Shift", "float", 3.0, 0, 20, 0.1),
        Param("split", "Color tear", "float", 0.6, 0, 3, 0.01),
    ]),
    Section("strobe", "Strobe", toggle=True, params=[
        Param("rate", "Rate", "choice", 1.0, options=RATE_CHOICES),
        Param("duty", "Flash length", "float", 0.25, 0.05, 0.9, 0.01),
        Param("mode", "Style", "choice", 0.0, options=((0.0, "Black between flashes"),
              (1.0, "White flash"), (2.0, "Invert flash"))),
        Param("amount", "Amount", "float", 1.0, 0, 1, 0.01),
    ]),
    Section("slice", "Slices", toggle=True, params=[
        Param("count", "Slices", "int", 12, 2, 64, 1),
        Param("shift", "Shift (%)", "float", 4.0, 0, 50, 0.1),
        Param("axis", "Direction", "choice", 0.0, options=((0.0, "Horizontal strips"),
                                                          (1.0, "Vertical strips"))),
        Param("motion", "Motion", "choice", 1.0, options=((0.0, "Jump each beat"),
              (1.0, "Smooth wave"), (2.0, "Fixed"))),
        Param("cycles", "Waves per loop", "int", 1, 1, 8, 1),
    ]),
    Section("grain", "Film grain", toggle=True, params=[
        Param("amount", "Amount", "float", 0.08, 0, 0.5, 0.005),
        Param("size", "Grain size", "float", 1.5, 1, 4, 0.05),
    ]),
    Section("vignette", "Vignette", toggle=True, params=[
        Param("amount", "Amount", "float", 0.6, 0, 1, 0.01),
        Param("size", "Size", "float", 0.8, 0.1, 1.6, 0.01),
        Param("softness", "Softness", "float", 0.7, 0.05, 1.5, 0.01),
        Param("roundness", "Roundness", "float", 1.0, 0, 1, 0.01),
    ]),
]}
LOGO_SPACE = Section("logo_space", "Around the logo", toggle=True, params=[
    Param("halo", "Reach (% of height)", "float", 18.0, 3, 45, 0.5, modulate=False,
          help="How far around the logo the effect spreads."),
    Param("wrap", "Bend around logo", "float", 0.5, 0, 1, 0.01,
          help="Pushes this layer's content out and around the logo, like water around a rock."),
    Param("ripple", "Ripples", "float", 0.35, 0, 1, 0.01,
          help="Rings flowing outward from the logo."),
    Param("ripple_cycles", "Ripple waves per loop", "int", 8, 1, 32, 1),
    Param("clear", "Darken behind logo", "float", 0.35, 0, 1, 0.01),
    Param("soften", "Soften behind logo", "float", 0.3, 0, 1, 0.01),
    Param("breathe", "Breathe on beat", "float", 0.4, 0, 1, 0.01),
    Param("rim", "Rim light", "float", 0.0, 0, 1.5, 0.01,
          help="A glowing band traced around the logo's space."),
    Param("rim_color", "Rim color", "color", "#ffffff"),
])

EFFECTS.update({s.key: s for s in [
    LOGO_SPACE,
    Section("melt", "Melt & smudge", toggle=True, params=[
        Param("reach", "Melt distance (% of height)", "float", 70.0, 5, 250, 1),
        Param("scale", "Swirl size", "float", 2.2, 0.5, 8, 0.05,
              help="Higher = smaller, busier streams going more directions."),
        Param("turbulence", "Turbulence", "float", 0.5, 0, 1, 0.01),
        Param("drip", "Drip downward", "float", 0.15, 0, 1, 0.01),
        Param("seed", "Pattern", "int", 3, 0, 24, 1, modulate=False,
              help="A different set of directions for the image to smear in."),
        Param("smudge", "Smudge", "float", 0.55, 0, 1, 0.01,
              help="0 = a clean liquid warp, 1 = long painted streaks."),
        Param("trips", "Out-and-back trips per loop", "int", 1, 1, 4, 1, randomize=False,
              modulate=False),
        Param("drive", "Pulses from", "choice", "bass", randomize=False,
              options=(("bass", "Kick in the track"), ("hits", "Any hit in the track"),
                       ("beat", "Beat grid")),
              help="What pushes the image along its path. With no track loaded, "
                   "it pulses on the beat grid."),
        Param("pulse_rate", "Pulse", "choice", 1.0, options=RATE_CHOICES, randomize=False),
        Param("glide", "Slow drift between pulses", "float", 0.18, 0, 1, 0.01,
              help="0 = freezes between pulses, 1 = steady speed with no pulsing."),
        Param("snap", "Pulse sharpness", "float", 7.0, 1.5, 16, 0.1, modulate=False),
    ]),
    Section("light_leak", "Light leak", toggle=True, params=[
        Param("amount", "Amount", "float", 0.5, 0, 1.5, 0.01),
        Param("size", "Size", "float", 0.8, 0.2, 2.5, 0.01),
        Param("cycles", "Drifts per loop", "int", 1, 1, 4, 1),
        Param("color_a", "Warm color", "color", "#ff9a4a"),
        Param("color_b", "Second color", "color", "#ff4f6d"),
    ]),
    Section("mist", "Mist / fog", toggle=True, params=[
        Param("density", "Density", "float", 0.9, 0, 1.5, 0.01),
        Param("height", "Hug the ground", "float", 0.5, 0, 1, 0.01),
        Param("scale", "Bank size", "float", 1.2, 0.3, 4, 0.01),
        Param("cycles", "Rolls per loop", "int", 1, 1, 4, 1),
        Param("color", "Color", "color", "#dfe7e4"),
    ]),
    Section("bokeh", "Bokeh lights", toggle=True, params=[
        Param("amount", "Amount", "float", 0.6, 0, 1.5, 0.01),
        Param("size", "Orb size", "float", 0.45, 0.1, 1, 0.01),
        Param("count", "Density", "float", 5.0, 1.5, 15, 0.1),
        Param("cycles", "Drift per loop", "int", 1, 1, 4, 1),
        Param("tint", "Tint", "color", "#fff1cf"),
    ]),
    Section("topo", "Topo contours", toggle=True, params=[
        Param("levels", "Contour lines", "int", 9, 3, 40, 1),
        Param("width", "Line width", "float", 1.2, 0.3, 4, 0.05),
        Param("amount", "Map look", "float", 0.8, 0, 1, 0.01,
              help="0 = lines over the image, 1 = dark map with just the lines."),
        Param("cycles", "Contour drift per loop", "int", 0, 0, 8, 1),
        Param("smooth", "Smoothing (% of height)", "float", 3.0, 0, 8, 0.05,
              help="Higher = bigger, calmer shapes; lower = contours follow fine detail."),
        Param("color", "Line color", "color", "#ffffff"),
    ]),
    Section("shake", "Trail shake", toggle=True, params=[
        Param("amount", "Bump on beat", "float", 0.5, 0, 1.5, 0.01),
        Param("rumble", "Engine rumble", "float", 0.2, 0, 1, 0.01),
        Param("decay", "Bump settle speed", "float", 7.0, 2, 15, 0.1),
    ]),
    Section("dust", "Kicked-up dust", toggle=True, params=[
        Param("amount", "Amount", "float", 0.7, 0, 1.5, 0.01),
        Param("size", "Grit size", "float", 1.0, 0.3, 3, 0.01),
        Param("wind", "Gusts per loop", "int", 1, 1, 4, 1),
        Param("haze", "Low haze", "float", 0.5, 0, 1, 0.01),
        Param("color", "Dust color", "color", "#b9a588"),
    ]),
]})

# The "Add effect" menu: (heading, effect keys)
EFFECT_GROUPS = (
    ("General", ("color", "palette", "hue_cycle", "invert", "blur", "glow", "feedback", "mirror",
                 "displace", "melt", "rgb_split", "glitch", "strobe", "slice", "grain", "vignette",
                 "logo_space")),
    ("meridian · nature", ("light_leak", "mist", "bokeh")),
    ("TECHOMA · trail", ("topo", "shake", "dust")),
)
EFFECT_MENU = tuple(k for _, keys in EFFECT_GROUPS for k in keys)


# ----------------------------------------------------------------- layers ---

BLEND_MODES = (("normal", "Normal"), ("add", "Add"), ("screen", "Screen"),
               ("multiply", "Multiply"), ("overlay", "Overlay"), ("soft_light", "Soft light"),
               ("difference", "Difference"), ("lighten", "Lighten"), ("darken", "Darken"))

LAYER_COMMON = Section("layer", "Layer", params=[
    Param("opacity", "Opacity", "float", 1.0, 0, 1, 0.01),
    Param("blend", "Blend mode", "choice", "normal", options=BLEND_MODES, randomize=False,
          help="How this layer mixes with the layers below. Screen/Add brighten, "
               "Multiply darkens, Difference makes graphic inversions."),
])

FOOTAGE = Section("footage", "Footage", params=[
    Param("source", "Video file", "file", "", randomize=False,
          file_filter="Video (*.mov *.mp4 *.m4v *.mts *.avi *.mkv)"),
    Param("trim_in", "Start at (s)", "float", 0.0, 0, 600, 0.01, randomize=False, modulate=False),
    Param("speed", "Speed", "float", 1.0, 0.05, 4, 0.01, modulate=False,
          help="0.25 on a 120 fps clip = true slow motion (every source frame used)."),
    Param("reverse", "Reverse", "bool", False),
    Param("loop_mode", "Loop seam", "choice", "crossfade",
          options=(("crossfade", "Crossfade"), ("pingpong", "Ping-pong"), ("cut", "Hard cut")),
          help="How the end of the loop joins the start. Crossfade and ping-pong are seamless."),
    Param("crossfade_beats", "Crossfade length (beats)", "float", 2.0, 0.25, 16, 0.25, modulate=False),
])

PHOTO = Section("photo", "Photo", params=[
    Param("source", "Image file", "file", "", randomize=False,
          file_filter="Images (*.jpg *.jpeg *.png *.heic *.tif *.tiff *.webp)"),
    Param("motion", "Motion", "choice", "zoom",
          options=(("still", "Still"), ("zoom", "Slow zoom in and out"),
                   ("pan", "Slow pan side to side"), ("orbit", "Drift in a circle"))),
    Param("motion_amount", "Motion amount", "float", 0.35, 0, 1, 0.01),
    Param("motion_cycles", "Motion cycles per loop", "int", 1, 1, 4, 1),
])

FRAMING = Section("framing", "Framing (this aspect)", params=[
    Param("zoom", "Zoom", "float", 1.0, 1, 4, 0.01),
    Param("pan_x", "Pan left / right", "float", 0.0, -1, 1, 0.01),
    Param("pan_y", "Pan up / down", "float", 0.0, -1, 1, 0.01),
])

FONT_CHOICES = (("Paladins", "Paladins"), ("Avenir Next", "Avenir Next"),
                ("Helvetica Neue", "Helvetica Neue"), ("Futura", "Futura"),
                ("Menlo", "Menlo"))

OVERLAY = Section("overlay", "Logo / text", params=[
    Param("mode", "Content", "choice", "image", randomize=False,
          options=(("image", "Logo image"), ("text", "Text"))),
    Param("source", "Logo file", "file", "", randomize=False,
          file_filter="Images (*.png *.svg *.jpg *.jpeg)"),
    Param("text", "Text", "text", "meridian", randomize=False),
    Param("font", "Font", "choice", "Paladins", options=FONT_CHOICES, randomize=False),
    Param("color", "Text color", "color", "#ffffff", randomize=False),
    Param("size", "Size", "float", 0.5, 0.02, 1.5, 0.01,
          help="Width as a fraction of the frame's shorter side, so it reads the same in every aspect."),
    Param("x", "Position X", "float", 0.0, -1, 1, 0.01),
    Param("y", "Position Y", "float", 0.0, -1, 1, 0.01),
    Param("anchor", "Position by", "choice", "center", randomize=False,
          options=(("center", "Center of the image"), ("line", "Its horizontal line")),
          help="Its horizontal line: places the line running through the logo exactly at the "
               "position above, so at 0 it sits on the middle of the frame at any size."),
    Param("rotation", "Rotation (deg)", "float", 0.0, -180, 180, 1, randomize=False),
    Param("animation", "Animation", "choice", "none",
          options=(("none", "None"), ("pulse", "Pulse on beat"), ("breathe", "Breathe per bar"),
                   ("drift", "Slow drift"), ("flicker", "Flicker on beat"))),
    Param("anim_amount", "Animation amount", "float", 0.3, 0, 1, 0.01),
])

LAYER_TYPES = {"footage": "Footage", "photo": "Photo", "generator": "Generator",
               "overlay": "Logo / text"}

AUDIO = Section("audio", "Audio (preview)", params=[
    Param("source", "Track", "file", "", randomize=False,
          file_filter="Audio (*.mp3 *.wav *.aif *.aiff *.m4a *.flac *.ogg)"),
    Param("offset", "Bar 1 starts at (s)", "float", 0.0, 0, 3600, 0.01, randomize=False,
          help="Where a downbeat is in the track, e.g. the drop. The visuals' bar 1 lines up here."),
    Param("volume", "Volume", "float", 0.8, 0, 1, 0.01, randomize=False),
])


# ------------------------------------------------------------- generators ---
# Each generator is a .frag file in shaders/generators with a header like:
#   // @name Flow field
#   // @pack meridian
#   // @param cycles int 1 1 6 "Motion cycles per loop"
#   // @param color_a color #0b3d2e "Deep color"
# A param `foo` becomes the uniform `p_foo`.

_PARAM_RE = re.compile(r'//\s*@param\s+(\w+)\s+(\w+)\s+(\S+)(?:\s+(\S+)\s+(\S+))?\s+"([^"]*)"')


@dataclass(frozen=True)
class Generator:
    key: str
    name: str
    pack: str
    section: Section
    source: str


@lru_cache(maxsize=None)
def generators() -> dict[str, Generator]:
    out = {}
    for path in sorted((SHADER_DIR / "generators").glob("*.frag")):
        src = path.read_text()
        name = re.search(r"//\s*@name\s+(.+)", src)
        pack = re.search(r"//\s*@pack\s+(\w+)", src)
        params = []
        for key, kind, default, lo, hi, label in _PARAM_RE.findall(src):
            if kind == "color":
                params.append(Param(key, label, "color", default))
            elif kind == "int":
                params.append(Param(key, label, "int", int(default), int(lo), int(hi), 1))
            else:
                lo_f, hi_f = float(lo), float(hi)
                params.append(Param(key, label, "float", float(default), lo_f, hi_f,
                                    (hi_f - lo_f) / 200))
        gname = name.group(1).strip() if name else path.stem
        out[path.stem] = Generator(path.stem, gname, pack.group(1) if pack else "",
                                   Section("shader", gname, params), src)
    return out


def generator_section() -> Section:
    gens = generators()
    opts = tuple((k, f"{g.name}  [{g.pack}]" if g.pack else g.name) for k, g in gens.items())
    return Section("generator", "Generator", params=[
        Param("shader", "Pattern", "choice", next(iter(gens), ""), options=opts, randomize=False),
        Param("transparent", "Black is see-through", "bool", False, randomize=False,
              help="Lets layers underneath show through the dark parts (good for white lines over footage)."),
    ] + palette_params(manual=True, default_source="manual"))

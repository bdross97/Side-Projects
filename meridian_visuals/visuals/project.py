"""Project model. A project is a plain JSON-able dict so saving, undo and
handing it to the export process are all just copies of the same data."""
from __future__ import annotations

import copy
import json
import re
import uuid
from pathlib import Path

from . import APP_DIR, EXPORT_DIR, PACKAGE_DIR
from .packs import PACK_DEFAULTS
from .schema import (ASPECTS, AUDIO, EFFECTS, FOOTAGE, FORMATS, FRAMING, LAYER_COMMON,
                     LAYER_TYPES, OVERLAY, PACKS, PHOTO, generator_section, generators)
from .timing import BAR_CHOICES, BPM_DEFAULT, BPM_MAX, BPM_MIN, LoopTiming

VERSION = 2
DEFAULT_LOGO = Path(PACK_DEFAULTS["meridian"]["overlay"]["source"])
BUILTIN_PRESET_DIR = PACKAGE_DIR / "presets"
USER_PRESET_DIR = APP_DIR / "presets"


def _uid() -> str:
    return uuid.uuid4().hex[:8]


# ---------------------------------------------------------------- effects ---

def new_effect(kind: str, pack: str = "meridian", **values) -> dict:
    fx = {"id": _uid(), "type": kind, "enabled": True, **values}
    if kind == "palette" and "palette_name" not in values:
        fx["palette_name"] = PACK_DEFAULTS[pack]["palette"]
    return normalize_effect(fx)


def normalize_effect(fx: dict) -> dict:
    out = EFFECTS[fx["type"]].fill(fx)
    out["enabled"] = bool(fx.get("enabled", True))
    out["id"] = fx.get("id") or _uid()
    out["type"] = fx["type"]
    return out


def _effects(values) -> list[dict]:
    """Effects are an ordered list. Phase 1 projects stored a fixed dict of
    four effects; those convert to a list, keeping only the ones switched on."""
    if isinstance(values, dict):
        values = [dict(v, type=k) for k, v in values.items() if v.get("enabled")]
    return [normalize_effect(fx) for fx in (values or []) if fx.get("type") in EFFECTS]


# ----------------------------------------------------------------- layers ---

def new_layer(kind: str, pack: str = "meridian", **params) -> dict:
    defaults = PACK_DEFAULTS[pack]
    if kind == "generator":
        shader = params.get("shader", defaults["generator"])
        gen = generators().get(shader)
        # A generator from this pack takes the pack palette; one from the
        # other pack keeps its own designed colors.
        source = "pack" if gen is None or gen.pack == pack else "manual"
        params = {"shader": shader, "palette_source": source,
                  "palette_name": defaults["palette"], **params}
    elif kind == "overlay":
        params = {**defaults["overlay"], **params}
    layer = {"id": _uid(), "type": kind, "name": LAYER_TYPES[kind], "visible": True,
             "params": params}
    layer = normalize_layer(layer)
    if kind == "generator":
        layer["name"] = generators()[layer["params"]["shader"]].name
    return layer


def normalize_layer(layer: dict) -> dict:
    layer = copy.deepcopy(layer)
    kind = layer["type"]
    layer.setdefault("id", _uid())
    layer.setdefault("name", LAYER_TYPES.get(kind, kind))
    layer["visible"] = bool(layer.get("visible", True))
    layer["layer"] = LAYER_COMMON.fill(layer.get("layer"))
    layer["effects"] = _effects(layer.get("effects"))
    params = layer.get("params") or {}
    if kind in ("footage", "photo"):
        layer["params"] = (FOOTAGE if kind == "footage" else PHOTO).fill(params)
        framing = layer.get("framing") or {}
        layer["framing"] = {a: FRAMING.fill(framing.get(a)) for a in ASPECTS}
    elif kind == "overlay":
        layer["params"] = OVERLAY.fill(params)
    elif kind == "generator":
        gens = generators()
        shader = params.get("shader") if params.get("shader") in gens else next(iter(gens))
        saved = params.get("shader_params") or {}
        # Keep settings for every shader the user has touched, so switching
        # generators back and forth doesn't lose tweaks.
        shader_params = {k: gens[k].section.fill(v) for k, v in saved.items() if k in gens}
        shader_params[shader] = gens[shader].section.fill(saved.get(shader))
        layer["params"] = {**generator_section().fill(params), "shader": shader,
                           "shader_params": shader_params}
    return layer


def new_project(pack: str = "meridian") -> dict:
    layers = [new_layer("generator", pack)]
    overlay = new_layer("overlay", pack)
    if overlay["params"]["mode"] == "text" or Path(overlay["params"]["source"]).exists():
        overlay["name"] = "meridian logo" if pack == "meridian" else "TECHOMA wordmark"
        layers.append(overlay)
    return normalize({"name": "untitled", "pack": pack, "layers": layers})


def normalize(project: dict) -> dict:
    p = copy.deepcopy(project)
    export = p.get("export") or {}
    return {
        "version": VERSION,
        "name": str(p.get("name") or "untitled"),
        "pack": p.get("pack") if p.get("pack") in dict(PACKS) else "meridian",
        "bpm": float(min(BPM_MAX, max(BPM_MIN, float(p.get("bpm", BPM_DEFAULT))))),
        "bars": int(p.get("bars")) if p.get("bars") in BAR_CHOICES else 8,
        "preview_format": p.get("preview_format") if p.get("preview_format") in FORMATS else "1080p",
        "layers": [normalize_layer(l) for l in p.get("layers", []) if l.get("type") in LAYER_TYPES],
        "global_effects": _effects(p.get("global_effects")),
        "audio": AUDIO.fill(p.get("audio")),
        "export": {
            "formats": [f for f in export.get("formats", ["1080p", "reels"]) if f in FORMATS],
            "folder": export.get("folder") or str(EXPORT_DIR),
            "audio": bool(export.get("audio", False)),
        },
    }


def timing(project: dict) -> LoopTiming:
    return LoopTiming(project["bpm"], project["bars"])


def save(project: dict, path: str | Path) -> None:
    Path(path).write_text(json.dumps(project, indent=2))


def load(path: str | Path) -> dict:
    return normalize(json.loads(Path(path).read_text()))


def slug(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "untitled"


def export_filename(project: dict, fmt_key: str, ext: str = "mp4") -> str:
    fmt = FORMATS[fmt_key]
    bpm = f"{project['bpm']:g}".replace(".", "p")
    return (f"{project['pack']}_{slug(project['name'])}_{bpm}bpm_"
            f"{project['bars']}bars_{fmt.width}x{fmt.height}.{ext}")


# ---------------------------------------------------------------- presets ---
# A preset is a "look": the layer stack and global effects (plus its pack and
# name), without tempo, audio or export settings. Built-in presets ship in
# visuals/presets; yours are saved in presets/ next to the app.

def list_presets() -> list[dict]:
    out = []
    for folder, builtin in ((BUILTIN_PRESET_DIR, True), (USER_PRESET_DIR, False)):
        for path in sorted(folder.glob("*.json")):
            try:
                data = json.loads(path.read_text())
            except (OSError, ValueError):
                continue
            out.append({"name": data.get("name", path.stem), "pack": data.get("pack", "meridian"),
                        "path": path, "builtin": builtin})
    return out


def save_preset(project: dict, name: str) -> Path:
    USER_PRESET_DIR.mkdir(exist_ok=True)
    path = USER_PRESET_DIR / f"{slug(project['pack'])}__{slug(name)}.json"
    data = {"name": name, "pack": project["pack"], "layers": project["layers"],
            "global_effects": project["global_effects"]}
    path.write_text(json.dumps(data, indent=2))
    return path


def apply_preset(project: dict, path: str | Path) -> dict:
    """The project with its look replaced by the preset's (tempo, audio and
    export settings stay)."""
    data = json.loads(Path(path).read_text())
    p = copy.deepcopy(project)
    p["name"] = data.get("name", p["name"])
    p["pack"] = data.get("pack", p["pack"])
    p["layers"] = data.get("layers", [])
    for layer in p["layers"]:
        layer["id"] = _uid()
    p["global_effects"] = data.get("global_effects", [])
    return normalize(p)

"""Modulators: make any number control move by itself, in time with the
tempo or in reaction to the audio.

A modulator lives next to the value it drives, e.g.
    layer["params"]["mods"]["size"] = {"source": "beat", "shape": "pulse", ...}
Each frame, every modulated value becomes
    base value + depth x (control's full range) x signal
where signal is 0..1 and depth runs -1..1 (negative moves it the other way).

Tempo sources repeat a whole number of times per loop, so they're always
seamless. Audio sources follow the track, so a loop using them won't repeat
exactly; they're for Instagram exports with the audio.
"""
from __future__ import annotations

import copy
import math

from .params import Param
from .timing import LoopTiming

TEMPO_SOURCES = {"beat": ("Every beat", 1), "2beats": ("Every 2 beats", 2), "bar": ("Every bar", 4),
                 "2bars": ("Every 2 bars", 8), "4bars": ("Every 4 bars", 16),
                 "loop": ("Once per loop (phrase)", None)}
AUDIO_SOURCES = {"bass": "Audio: kick / bass", "mid": "Audio: mids", "high": "Audio: highs",
                 "level": "Audio: loudness", "hits": "Audio: hits (any drum hit)"}
SHAPES = {"sine": "Smooth wave", "triangle": "Triangle", "ramp_up": "Ramp up", "ramp_down": "Ramp down",
          "pulse": "Hit + fade (pulse)", "square": "On / off", "random": "Random steps"}

DEFAULT = {"source": "beat", "shape": "pulse", "rate": 1, "depth": 0.3}


def normalize_mod(spec: dict, param: Param) -> dict:
    s = {**DEFAULT, **(spec or {})}
    if s["source"] not in TEMPO_SOURCES and s["source"] not in AUDIO_SOURCES:
        s["source"] = DEFAULT["source"]
    if s["shape"] not in SHAPES:
        s["shape"] = DEFAULT["shape"]
    return {"source": s["source"], "shape": s["shape"],
            "rate": int(min(8, max(1, int(s["rate"])))),
            "depth": float(min(1.0, max(-1.0, float(s["depth"])))),
            "min": float(param.min), "max": float(param.max), "int": param.kind == "int"}


def describe(spec: dict) -> str:
    src = TEMPO_SOURCES.get(spec["source"], (AUDIO_SOURCES.get(spec["source"], "?"),))[0]
    shape = "" if spec["source"] in AUDIO_SOURCES else f", {SHAPES[spec['shape']].lower()}"
    rate = f" x{spec['rate']}" if spec["rate"] > 1 and spec["source"] in TEMPO_SOURCES else ""
    return f"{src}{rate}{shape}, depth {spec['depth'] * 100:+.0f}%"


def _hash01(n: int, salt: int) -> float:
    x = (n * 2654435761 + salt * 40503 + 12345) & 0xFFFFFFFF
    x ^= x >> 15
    x = (x * 2246822519) & 0xFFFFFFFF
    x ^= x >> 13
    return (x & 0xFFFF) / 65535.0


def signal(spec: dict, timing: LoopTiming, frame: float, audio: dict | None, salt: int = 0) -> float:
    src = spec["source"]
    if src in AUDIO_SOURCES:
        return float(audio.get(src, 0.0)) if audio else 0.0
    unit = TEMPO_SOURCES[src][1] or timing.beats
    pos = timing.beat_position(frame) / unit * spec["rate"]     # cycles elapsed
    ph = pos % 1.0
    shape = spec["shape"]
    if shape == "sine":
        return 0.5 - 0.5 * math.cos(2 * math.pi * ph)
    if shape == "triangle":
        return 1.0 - abs(2.0 * ph - 1.0)
    if shape == "ramp_up":
        return ph
    if shape == "ramp_down":
        return 1.0 - ph
    if shape == "pulse":
        return math.exp(-ph * 6.0)
    if shape == "square":
        return 1.0 if ph < 0.5 else 0.0
    steps = round(timing.beats / unit * spec["rate"])            # random: new value each step
    return _hash01(int(math.floor(pos)) % max(1, steps), salt)


def _walk(node, fn):
    if isinstance(node, dict):
        if "mods" in node:
            fn(node)
        for v in node.values():
            if isinstance(v, (dict, list)):
                _walk(v, fn)
    elif isinstance(node, list):
        for v in node:
            _walk(v, fn)


def has_mods(project: dict) -> bool:
    found = []
    _walk(project, lambda d: found.append(1))
    return bool(found)


def uses_audio(project: dict) -> bool:
    found = []
    _walk(project, lambda d: found.extend(m for m in d["mods"].values()
                                          if m["source"] in AUDIO_SOURCES))
    return bool(found)


def modulate(project: dict, frame: float, timing: LoopTiming, audio: dict | None) -> dict:
    """A copy of the project with every modulated value moved for this frame."""
    if not has_mods(project):
        return project
    p = copy.deepcopy(project)

    def apply(d):
        for key, spec in d["mods"].items():
            if key not in d:
                continue
            sig = signal(spec, timing, frame, audio, salt=sum(map(ord, key)))
            v = d[key] + spec["depth"] * (spec["max"] - spec["min"]) * sig
            v = min(spec["max"], max(spec["min"], v))
            d[key] = int(round(v)) if spec["int"] else v
    _walk(p, apply)
    return p

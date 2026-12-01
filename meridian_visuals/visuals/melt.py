"""Timing for the Melt & smudge effect.

The melted picture depends only on one number, progress: 0 = the untouched
image, 1 = fully melted. Melting out and molding back use the same paths, so
going back retraces the way out exactly.

Pulses only change how fast progress moves. Each out or back stretch is
normalized to run exactly 0 -> 1 (or 1 -> 0), so the loop always closes
seamlessly, even when real kicks in a track set the pace.
"""
from __future__ import annotations

import math

from .timing import LoopTiming

AUDIO_DRIVES = ("bass", "hits")


def _pulses(x: float, snap: float) -> float:
    """Steps up by 1 per unit of x: a fast surge at each pulse, then settling."""
    f = x - math.floor(x)
    return math.floor(x) + (1 - math.exp(-f * snap)) / (1 - math.exp(-snap))


def progress(e: dict, timing: LoopTiming, frame: float, track=None) -> float:
    """0..1 melt amount for this frame. `track` is (analysis.Features, track
    seconds where this loop pass starts, loop seconds), or None for no audio;
    without a track, audio-driven pulses fall back to the beat grid."""
    segments = 2 * int(e["trips"])
    x = timing.phase(frame) * segments
    j = min(int(x), segments - 1)
    tf = x - j
    pulse = None
    if track is not None and e["drive"] in AUDIO_DRIVES:
        feats, start, length = track
        a, b = start + j / segments * length, start + (j + 1) / segments * length
        pulse = feats.pulse_fraction(e["drive"], a, b, a + tf * (b - a), 1.0 + e["snap"] / 3.0)
    if pulse is None:
        rate = float(e["pulse_rate"]) if e["drive"] == "beat" else 1.0
        per_segment = timing.beats / segments * rate
        x0, x1 = j * per_segment, (j + 1) * per_segment
        p0 = _pulses(x0, e["snap"])
        pulse = (_pulses(x0 + tf * (x1 - x0), e["snap"]) - p0) / (_pulses(x1, e["snap"]) - p0)
    q = e["glide"] * tf + (1 - e["glide"]) * pulse
    return q if j % 2 == 0 else 1.0 - q


def uses_track(project: dict) -> bool:
    stacks = [l["effects"] for l in project["layers"] if l["visible"]] + [project["global_effects"]]
    return any(e["type"] == "melt" and e["enabled"] and e["drive"] in AUDIO_DRIVES
               for stack in stacks for e in stack)

"""Audio analysis for audio-reactive visuals (numpy only).

For every 1/120 s of the track we measure:
  bass  - energy 30-150 Hz (kicks, sub)
  mid   - energy 150-2000 Hz (vocals, synths, snares)
  high  - energy 2-12 kHz (hats, cymbals, air)
  level - overall loudness
  hits  - onsets: how suddenly new sound arrives (any drum hit or stab)
Each is scaled to 0..1 for this track (quiet parts near 0, its loudest near
1) and smoothed with a fast attack / short release, like a VU meter, so the
visuals snap on hits and ease off.

We also estimate the tempo and where the beats fall, to help set BPM and
"bar 1".
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from . import CACHE_DIR

FEATURE_RATE = 120                     # values per second
FEATURES = ("bass", "mid", "high", "level", "hits")
FEATURE_LABELS = {"bass": "Kick / bass", "mid": "Mids", "high": "Highs",
                  "level": "Loudness", "hits": "Hits (any drum hit)"}
WIN = 2048
BANDS = {"bass": (30, 150), "mid": (150, 2000), "high": (2000, 12000)}
RELEASE = {"bass": 0.12, "mid": 0.15, "high": 0.08, "level": 0.2, "hits": 0.1}


@dataclass
class Features:
    data: dict[str, np.ndarray]        # name -> float32 array at FEATURE_RATE
    bpm: float                         # estimated tempo
    beat_offset: float                 # seconds to the first estimated beat
    _cum: dict = field(default_factory=dict, repr=False)

    def at(self, seconds: float) -> dict[str, float]:
        out = {}
        for k, arr in self.data.items():
            x = seconds * FEATURE_RATE
            i = int(np.clip(np.floor(x), 0, len(arr) - 1))
            j = min(i + 1, len(arr) - 1)
            f = float(np.clip(x - i, 0, 1))
            out[k] = float(arr[i] * (1 - f) + arr[j] * f)
        return out

    def pulse_fraction(self, name: str, start: float, end: float, t: float,
                       power: float) -> float | None:
        """How much of the [start, end] window's pulse energy has happened by
        time t (0..1). A higher power concentrates it on the peaks. None if
        the window is silent."""
        key = (name, round(power, 2))
        if key not in self._cum:
            self._cum[key] = np.cumsum(self.data[name].astype(np.float64) ** power)
        cum = self._cum[key]
        c0 = _interp(cum, start)
        total = _interp(cum, end) - c0
        if total < 1e-6:
            return None
        return float(np.clip((_interp(cum, t) - c0) / total, 0.0, 1.0))


def _interp(arr: np.ndarray, seconds: float) -> float:
    x = float(np.clip(seconds * FEATURE_RATE, 0, len(arr) - 1))
    i = int(x)
    j = min(i + 1, len(arr) - 1)
    return float(arr[i] + (arr[j] - arr[i]) * (x - i))


def _normalize(x: np.ndarray, lo_pct=10, hi_pct=99.5, window_db=None) -> np.ndarray:
    lo, hi = np.percentile(x, lo_pct), np.percentile(x, hi_pct)
    if window_db is not None:
        lo = max(lo, hi - window_db)   # only the top N dB matter, so hits read as hits
    return np.clip((x - lo) / max(hi - lo, 1e-6), 0, 1).astype(np.float32)


def _envelope(x: np.ndarray, release_s: float) -> np.ndarray:
    """Instant rise, exponential fall."""
    r = np.exp(-1.0 / (release_s * FEATURE_RATE))
    out = np.empty_like(x)
    y = 0.0
    for i, v in enumerate(x):
        y = v if v > y else y * r
        out[i] = y
    return out


def analyze(samples: np.ndarray, rate: int) -> Features:
    mono = samples.astype(np.float32).mean(axis=1) / 32768.0
    hop = rate // FEATURE_RATE
    n = len(mono) // hop
    pad = np.pad(mono, (WIN // 2, WIN // 2 + hop))
    window = np.hanning(WIN).astype(np.float32)
    freqs = np.fft.rfftfreq(WIN, 1.0 / rate)
    band_idx = {k: (freqs >= lo) & (freqs < hi) for k, (lo, hi) in BANDS.items()}
    energy = {k: np.empty(n, np.float32) for k in (*BANDS, "level")}
    flux = np.zeros(n, np.float32)
    bass_flux = np.zeros(n, np.float32)
    prev = None
    chunk = 2048
    for start in range(0, n, chunk):
        idx = np.arange(start, min(n, start + chunk))
        frames = pad[(idx * hop)[:, None] + np.arange(WIN)[None, :]] * window
        mag = np.abs(np.fft.rfft(frames, axis=1)).astype(np.float32)
        power = mag ** 2
        for k, sel in band_idx.items():
            energy[k][idx] = 10 * np.log10(power[:, sel].sum(1) + 1e-10)
        energy["level"][idx] = 10 * np.log10(power.sum(1) + 1e-10)
        logmag = np.log1p(mag * 10)
        if prev is not None:
            logmag_prev = np.vstack([prev[None], logmag[:-1]])
        else:
            logmag_prev = np.vstack([logmag[:1], logmag[:-1]])
        diff = np.maximum(logmag - logmag_prev, 0)
        flux[idx] = diff.sum(1)
        bass_flux[idx] = diff[:, band_idx["bass"]].sum(1)
        prev = logmag[-1]
    data = {k: _envelope(_normalize(v, window_db=30), RELEASE[k]) for k, v in energy.items()}
    data["hits"] = _envelope(_normalize(flux, 50, 99.5), RELEASE["hits"])
    bpm, offset = estimate_beats(flux, bass_flux)
    return Features(data, bpm, offset)


def estimate_beats(flux: np.ndarray, bass_flux: np.ndarray,
                   lo_bpm: float = 90, hi_bpm: float = 150) -> tuple[float, float]:
    """Tempo from the self-similarity of the onset signal (how strongly it
    repeats at each candidate beat length), then the beat position that
    lines up best with the kicks."""
    env = flux - np.convolve(flux, np.ones(FEATURE_RATE) / FEATURE_RATE, "same")
    env = np.maximum(env, 0)
    size = 1 << int(np.ceil(np.log2(len(env) * 2)))
    spec = np.fft.rfft(env, size)
    ac = np.fft.irfft(spec * np.conj(spec), size)[: len(env)]
    bpms = np.arange(lo_bpm, hi_bpm + 0.01, 0.05)
    lags = 60.0 * FEATURE_RATE / bpms

    def at(lag):
        return np.interp(lag, np.arange(len(ac)), ac)
    # Also reward 2- and 4-beat repeats (bars), which steadies the estimate.
    score = at(lags) + 0.5 * at(lags * 2) + 0.25 * at(lags * 4)
    bpm = float(bpms[np.argmax(score)])
    # Refine: repeats 8 and 16 beats apart pin the tempo down much more finely.
    fine = np.arange(bpm - 1.0, bpm + 1.0, 0.01)
    fl = 60.0 * FEATURE_RATE / fine
    fine_score = at(fl * 8) + at(fl * 16) + 0.5 * at(fl * 4)
    bpm = round(float(fine[np.argmax(fine_score)]), 1)
    if abs(bpm - round(bpm)) < 0.3:
        bpm = float(round(bpm))           # dance music is almost always whole-number BPM
    period = 60.0 * FEATURE_RATE / bpm
    kick = np.maximum(bass_flux - np.convolve(bass_flux, np.ones(31) / 31, "same"), 0)
    phases = np.arange(0, period, 0.5)
    strength = [kick[np.round(np.arange(ph, len(kick) - 1, period)).astype(int)].mean()
                for ph in phases]
    offset = float(phases[int(np.argmax(strength))] / FEATURE_RATE)
    return bpm, offset


def _cache_path(path: str) -> Path:
    p = Path(path)
    h = hashlib.sha1(f"{p.resolve()}|{p.stat().st_mtime}|v2".encode()).hexdigest()[:16]
    return CACHE_DIR / "analysis" / f"{p.stem[:40]}_{h}.npz"


def load_or_analyze(path: str, samples: np.ndarray | None = None, rate: int = 48000) -> Features:
    cache = _cache_path(path)
    if cache.exists():
        z = np.load(cache)
        return Features({k: z[k] for k in FEATURES}, float(z["bpm"]), float(z["offset"]))
    if samples is None:
        from .audio import RATE, load_track
        samples, rate = load_track(path).samples, RATE
    feats = analyze(samples, rate)
    cache.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(cache, bpm=feats.bpm, offset=feats.beat_offset, **feats.data)
    return feats

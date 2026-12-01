"""Audio playback for the preview.

The whole track is decoded into memory once (PyAV), then streamed to the
sound card by `sounddevice`. Because we hand the sound card every sample
ourselves, we know exactly which sample is coming out of the speakers, and
the preview uses that as its clock. The visuals stay locked to the music
however long it plays.
"""
from __future__ import annotations

import threading
from dataclasses import dataclass
from pathlib import Path

import av
import numpy as np

RATE = 48000


@dataclass
class Track:
    path: str
    samples: np.ndarray   # int16, shape (n, 2)

    @property
    def duration(self) -> float:
        return len(self.samples) / RATE


def load_track(path: str) -> Track:
    chunks = []
    with av.open(path) as container:
        stream = container.streams.audio[0]
        resampler = av.AudioResampler(format="s16", layout="stereo", rate=RATE)
        for frame in container.decode(stream):
            for out in resampler.resample(frame):
                chunks.append(out.to_ndarray().reshape(-1, 2))
        for out in resampler.resample(None):
            chunks.append(out.to_ndarray().reshape(-1, 2))
    if not chunks:
        raise ValueError("no audio found in this file")
    return Track(path, np.ascontiguousarray(np.concatenate(chunks)))


class AudioPlayer:
    def __init__(self):
        self.track: Track | None = None
        self.features = None      # analysis.Features once analyzed
        self.volume = 0.8
        self.playing = False
        self.status = ""          # shown in the UI: "", "loading", "ready", or an error
        self.version = 0          # bumps when loading finishes
        self._pos = 0             # next sample to hand to the sound card
        self._clock = (0, 0.0)    # (sample at that buffer's start, when it reaches the speaker)
        self._stream = None
        self._lock = threading.Lock()
        self._loading = None

    # ------------------------------------------------------------- loading --
    def load(self, path: str):
        """Decode in the background; `status` / `version` report progress."""
        self.stop_stream()
        self.track = None
        self.features = None
        self._loading = path
        if not path:
            self.status = ""
            self.version += 1
            return
        self.status = "loading"

        def work():
            try:
                track = load_track(path)
                err = ""
            except Exception as e:   # shown in the panel
                track, err = None, f"Couldn't play this file: {e}"
            if self._loading != path:
                return               # a different file was chosen meanwhile
            if track is None:
                self.status = err
                self.version += 1
                return
            self.track = track
            self.status = "analyzing"
            self.version += 1
            try:
                from .analysis import load_or_analyze
                feats = load_or_analyze(path, track.samples, RATE)
            except Exception as e:   # playback still works without analysis
                feats, err = None, f"Audio analysis failed: {e}"
            if self._loading != path:
                return
            self.features = feats
            self.status = "ready" if feats is not None else err
            self.version += 1
        threading.Thread(target=work, daemon=True).start()

    def _open_stream(self):
        """Must run on the main thread: on macOS, opening the sound device
        from a background thread can hang while the app is running."""
        if self._stream is not None:
            return
        import sounddevice as sd
        self._stream = sd.OutputStream(samplerate=RATE, channels=2, dtype="int16",
                                       callback=self._callback, latency="low")
        self._stream.start()

    def stop_stream(self):
        if self._stream is not None:
            self._stream.stop()
            self._stream.close()
            self._stream = None

    # ------------------------------------------------------------ playback --
    def _callback(self, outdata, frames, time_info, status):
        with self._lock:
            tr = self.track
            if tr is None or not self.playing:
                outdata.fill(0)
                return
            n = len(tr.samples)
            idx = (np.arange(self._pos, self._pos + frames)) % n   # wraps to the start at the end
            chunk = tr.samples[idx]
            if self.volume < 0.999:
                chunk = (chunk.astype(np.float32) * self.volume).astype(np.int16)
            outdata[:] = chunk
            self._clock = (self._pos, time_info.outputBufferDacTime)
            self._pos += frames

    def position(self) -> float:
        """Seconds into the track that are audible right now."""
        with self._lock:
            pos, dac = self._clock
            if not self.playing or self._stream is None:
                return self._pos / RATE
            now = self._stream.time
        return max(0.0, (pos / RATE) + (now - dac)) if dac else self._pos / RATE

    def seek(self, seconds: float):
        with self._lock:
            n = len(self.track.samples) if self.track else 1
            self._pos = int(max(0.0, seconds) * RATE) % max(n, 1)
            self._clock = (self._pos, 0.0)

    def play(self):
        if self.track is not None:
            self._open_stream()
        with self._lock:
            self.playing = True
            self._clock = (self._pos, 0.0)

    def pause(self):
        with self._lock:
            self.playing = False

    @property
    def ready(self) -> bool:
        return self.track is not None

    def levels(self) -> dict | None:
        """Analysis values at the audible position (for audio-reactive visuals)."""
        if self.features is None:
            return None
        return self.features.at(self.position())


def loop_frame(track_seconds: float, offset: float, bpm: float, beats: int, frames: int) -> float:
    """Which loop frame matches this point in the track. Uses exact musical
    time (not the rounded loop length), so it never drifts."""
    beat = (track_seconds - offset) * bpm / 60.0
    return (beat % beats) / beats * frames


def track_time(frame: float, current: float, offset: float, bpm: float, beats: int,
               frames: int) -> float:
    """Track position for a scrubbed loop frame, staying in the current pass."""
    loop_s = beats * 60.0 / bpm
    loop_index = max(0.0, (current - offset) // loop_s)
    return offset + loop_index * loop_s + frame / frames * loop_s

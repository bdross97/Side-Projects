"""Run:  .venv/bin/python -m unittest discover tests"""
import os
import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

# Text/SVG logos are drawn with Qt, which needs an app object (no window).
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
from PySide6.QtGui import QGuiApplication  # noqa: E402
_app = QGuiApplication.instance() or QGuiApplication([])

from visuals import project as proj
from visuals.media import ClipInfo, source_times
from visuals.timing import LoopTiming


class TimingTests(unittest.TestCase):
    def test_frames_round_to_nearest(self):
        t = LoopTiming(124, 8)
        self.assertEqual(t.frames, 465)            # 464.52 exact
        self.assertAlmostEqual(t.effective_bpm, 123.87, places=2)
        self.assertEqual(LoopTiming(120, 4).frames, 240)  # 120 BPM lands exactly

    def test_phase_wraps(self):
        t = LoopTiming(124, 8)
        self.assertAlmostEqual(t.phase(t.frames), 0.0)
        self.assertAlmostEqual(t.beat_position(t.frames / 2), 16.0)


class FootageLoopTests(unittest.TestCase):
    info = ClipInfo("x.mov", 1920, 1080, 120.0, 60.0, False)

    def params(self, **kw):
        layer = proj.new_layer("footage", source="x.mov", **kw)
        return layer["params"]

    def test_crossfade_is_continuous_across_seam(self):
        t = LoopTiming(124, 8)
        for reverse in (False, True):
            p = self.params(speed=0.5, trim_in=3.0, loop_mode="crossfade", reverse=reverse)
            last = source_times(p, self.info, t, t.frames - 1)
            first = source_times(p, self.info, t, 0)
            # Frame 0 shows (fully weighted) what would follow the last frame.
            dominant = max(first, key=lambda e: e[1])[0]
            self.assertAlmostEqual(dominant - last[0][0], (-1 if reverse else 1) * 0.5 / 30, places=4)

    def test_pingpong_returns_to_start(self):
        t = LoopTiming(124, 8)
        p = self.params(loop_mode="pingpong")
        self.assertAlmostEqual(source_times(p, self.info, t, 0)[0][0],
                               source_times(p, self.info, t, t.frames)[0][0])


class ProjectTests(unittest.TestCase):
    def test_phase1_effects_convert_to_list(self):
        old = {"layers": [{"type": "generator", "params": {"shader": "flow"},
                           "effects": {"color": {"enabled": True, "hue": 30},
                                       "blur": {"enabled": False}}}],
               "global_effects": {"glow": {"enabled": True, "intensity": 2.0}}}
        p = proj.normalize(old)
        self.assertEqual([e["type"] for e in p["layers"][0]["effects"]], ["color"])
        self.assertEqual(p["layers"][0]["effects"][0]["hue"], 30)
        self.assertEqual(p["global_effects"][0]["intensity"], 2.0)

    def test_presets_load(self):
        for preset in proj.list_presets():
            p = proj.apply_preset(proj.new_project(), preset["path"])
            self.assertTrue(p["layers"], preset["name"])


class PaletteTests(unittest.TestCase):
    def test_extract_finds_colors_dark_to_light(self):
        import tempfile
        from PIL import Image
        from visuals.palette import extract
        img = np.zeros((90, 90, 3), np.uint8)
        img[:30] = (10, 20, 60)       # navy
        img[30:60] = (230, 120, 40)   # orange
        img[60:] = (250, 240, 220)    # cream
        with tempfile.NamedTemporaryFile(suffix=".png") as f:
            Image.fromarray(img).save(f.name)
            cols = extract(f.name)
            self.assertEqual(cols, extract(f.name))          # deterministic
        lum = [sum(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in cols]
        self.assertEqual(lum, sorted(lum))
        self.assertIn("#0a143c", cols)
        self.assertIn("#faf0dc", cols)


class ModulatorTests(unittest.TestCase):
    def test_tempo_mods_loop_and_stay_in_range(self):
        from visuals.mods import SHAPES, TEMPO_SOURCES, modulate
        t = LoopTiming(124, 8)
        for src in TEMPO_SOURCES:
            for shape in SHAPES:
                with self.subTest(source=src, shape=shape):
                    p = proj.new_project()
                    p["layers"][1]["params"]["mods"] = {"size": {"source": src, "shape": shape,
                                                                 "rate": 2, "depth": 0.5}}
                    p = proj.normalize(p)
                    a = modulate(p, 0, t, None)["layers"][1]["params"]["size"]
                    b = modulate(p, t.frames, t, None)["layers"][1]["params"]["size"]
                    self.assertAlmostEqual(a, b, places=6)
                    vals = [modulate(p, f, t, None)["layers"][1]["params"]["size"] for f in range(0, t.frames, 7)]
                    self.assertTrue(all(0.02 <= v <= 1.5 for v in vals))

    def test_audio_mod_follows_audio(self):
        from visuals.mods import modulate
        p = proj.new_project()
        p["layers"][1]["params"]["mods"] = {"size": {"source": "bass", "depth": 0.5}}
        p = proj.normalize(p)
        t = LoopTiming(124, 8)
        base = p["layers"][1]["params"]["size"]
        self.assertEqual(modulate(p, 3, t, None)["layers"][1]["params"]["size"], base)
        self.assertGreater(modulate(p, 3, t, {"bass": 1.0})["layers"][1]["params"]["size"], base)


class AnalysisTests(unittest.TestCase):
    def test_finds_tempo_and_kicks(self):
        from visuals.analysis import analyze
        rate, bpm, off = 48000, 128.0, 0.25
        n = rate * 30
        sig = np.zeros(n)
        beat = 60 / bpm
        tt = np.arange(int(0.2 * rate)) / rate
        kick = np.sin(2 * np.pi * (50 + 70 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 14)
        k = 0
        while off + k * beat + 0.2 < 30:
            i = int((off + k * beat) * rate)
            sig[i:i + len(kick)] += kick
            k += 1
        f = analyze((np.stack([sig, sig], 1) * 20000).astype(np.int16), rate)
        self.assertAlmostEqual(f.bpm, bpm, delta=0.2)
        self.assertLess(abs(((f.beat_offset - off + beat / 2) % beat) - beat / 2), 0.03)
        self.assertGreater(f.at(off + 5 * beat + 0.01)["bass"], f.at(off + 5.5 * beat)["bass"] + 0.3)


class MeltTimingTests(unittest.TestCase):
    def fx(self, **kw):
        return proj.new_effect("melt", **kw)

    def test_goes_out_and_back_and_closes(self):
        from visuals.melt import progress
        t = LoopTiming(124, 8)
        for trips in (1, 2, 3, 4):
            e = self.fx(drive="beat", trips=trips)
            self.assertAlmostEqual(progress(e, t, 0), 0.0)
            self.assertAlmostEqual(progress(e, t, t.frames), 0.0)
            self.assertAlmostEqual(progress(e, t, t.frames / (2 * trips)), 1.0, places=6)

    def test_surges_on_pulse_then_slows(self):
        from visuals.melt import progress
        t = LoopTiming(120, 8)        # 15 frames per beat
        e = self.fx(drive="beat", glide=0.1)
        surge = progress(e, t, 4) - progress(e, t, 0)
        drift = progress(e, t, 14) - progress(e, t, 10)
        self.assertGreater(surge, drift * 5)

    def test_track_kicks_set_the_pace_and_loop_still_closes(self):
        from visuals.analysis import FEATURE_RATE, Features
        from visuals.melt import progress
        bass = np.zeros(FEATURE_RATE * 20, np.float32)
        bass[::FEATURE_RATE // 2] = 1.0      # a kick every half second, nothing between
        feats = Features({"bass": bass}, 120.0, 0.0)
        t = LoopTiming(120, 4)
        e = self.fx(drive="bass", glide=0.0)
        track = (feats, 2.0, t.seconds)
        self.assertAlmostEqual(progress(e, t, 0, track), 0.0, places=3)
        self.assertAlmostEqual(progress(e, t, t.frames / 2 - 1e-6, track), 1.0, places=3)
        self.assertAlmostEqual(progress(e, t, t.frames - 1e-6, track), 0.0, places=3)
        # between kicks nothing moves with glide at 0
        self.assertAlmostEqual(progress(e, t, 3.5, track), progress(e, t, 12.5, track), places=6)

    def test_no_track_falls_back_to_beat_grid(self):
        from visuals.melt import progress
        t = LoopTiming(120, 4)
        self.assertEqual(progress(self.fx(drive="bass"), t, 40),
                         progress(self.fx(drive="beat"), t, 40))


@unittest.skipIf(os.environ.get("SKIP_GL"), "GPU tests skipped")
class MeltImageTests(unittest.TestCase):
    def test_starts_untouched_and_retraces_exactly(self):
        from visuals.render.engine import Engine
        eng = Engine()
        t = LoopTiming(120, 4)        # 240 frames
        size = (256, 144)

        def shot(p, i):
            return np.frombuffer(eng.read_rgb(eng.render(p, i, size, "16:9", None, t)),
                                 np.uint8).astype(float)
        base = proj.new_layer("generator", shader="bloom")
        plain = proj.normalize({"layers": [base], "bpm": 120, "bars": 4})
        melted = proj.normalize_layer(base)
        melted["effects"] = [proj.new_effect("melt", drive="beat", glide=1.0)]   # steady speed
        p = proj.normalize({"layers": [melted], "bpm": 120, "bars": 4})
        self.assertLess(np.abs(shot(p, 0) - shot(plain, 0)).mean(), 0.5)
        self.assertGreater(np.abs(shot(p, 120) - shot(plain, 120)).mean(), 3.0)
        # bloom only moves slowly per bar, so freeze it by comparing a bar apart in its own cycle
        melted["params"]["shader_params"]["bloom"].update(breathe=0.0, spin=0)
        p = proj.normalize({"layers": [melted], "bpm": 120, "bars": 4})
        self.assertLess(np.abs(shot(p, 60) - shot(p, 180)).mean(), 0.5)   # same melt, out vs back


@unittest.skipIf(os.environ.get("SKIP_GL"), "GPU tests skipped")
class LogoLineTests(unittest.TestCase):
    """'Position by its line' has to find a logo's line and leave other artwork alone."""

    def _offset(self, alpha):
        from visuals.raster import overlay_line_offset
        rgba = np.zeros((*alpha.shape, 4), np.uint8)
        rgba[..., :3] = 255
        rgba[..., 3] = alpha
        with tempfile.TemporaryDirectory() as d:
            path = str(Path(d) / "logo.png")
            Image.fromarray(rgba).save(path)
            params = {"mode": "image", "source": path, "text": "", "font": "", "color": "#ffffff"}
            return overlay_line_offset(params, 400)

    def test_finds_a_line_below_center(self):
        a = np.zeros((160, 400), np.uint8)
        a[40:120, 100:110] = 255            # a letter stroke
        a[110:114, 10:390] = 255            # the line, centered on row 112
        self.assertAlmostEqual(self._offset(a), 112 / 160 - 0.5, delta=0.02)

    def test_no_line_stays_centered(self):
        strokes = np.zeros((160, 400), np.uint8)
        strokes[40:120, 100:110] = 255
        self.assertEqual(self._offset(strokes), 0.0)
        self.assertEqual(self._offset(np.full((160, 400), 255, np.uint8)), 0.0)


class GeneratorSeamTests(unittest.TestCase):
    """Each generator's jump from last frame to first must look like any
    other frame step, i.e. the loop is invisible."""

    def test_generators_loop(self):
        from visuals.render.engine import Engine
        from visuals.schema import generators
        eng = Engine()
        t = LoopTiming(124, 4)
        size = (256, 144)

        def frame(p, i):
            final = eng.render(p, i, size, "16:9", None, t)
            return np.frombuffer(eng.read_rgb(final), np.uint8).reshape(144, 256, 3).astype(float)

        for key in generators():
            with self.subTest(generator=key):
                gen = proj.new_layer("generator", shader=key)
                p = proj.normalize({"layers": [gen], "bpm": 124, "bars": 4})
                f_last, f0, f1, f2 = (frame(p, i) for i in (t.frames - 1, 0, 1, 2))
                seam = np.abs(f0 - f_last).mean()
                # The seam is also a beat boundary, so compare against the
                # step across a beat boundary inside the loop too.
                b = int(np.ceil(t.frames_per_beat * 4))
                fb0, fb1 = frame(p, b - 1), frame(p, b)
                normal = max(np.abs(f1 - f0).mean(), np.abs(f2 - f1).mean(),
                             np.abs(fb1 - fb0).mean())
                self.assertLessEqual(seam, normal * 1.6 + 0.5, f"{key}: seam {seam:.2f} vs step {normal:.2f}")
                self.assertEqual(eng.errors, {})

    def test_effects_loop(self):
        """Every effect, including trails after the export pre-roll."""
        from visuals.render.engine import Engine, feedback_warmup
        from visuals.schema import EFFECTS
        eng = Engine()
        t = LoopTiming(124, 4)
        size = (256, 144)

        for kind in EFFECTS:
            with self.subTest(effect=kind):
                gen = proj.new_layer("generator", shader="tunnel")
                gen["effects"] = [proj.new_effect(kind)]
                logo = proj.new_layer("overlay", "techoma", animation="none")   # for "Around the logo"
                p = proj.normalize({"layers": [gen, logo], "bpm": 124, "bars": 4})
                warm = feedback_warmup(p, t.frames)
                for i in range(t.frames - max(warm, 1), t.frames):   # like the exporter
                    eng.render(p, i, size, "16:9", None, t)
                b = int(np.ceil(t.frames_per_beat * 4))
                # Render last frame, then 0.. in order so trails stay continuous.
                f_last = np.frombuffer(eng.read_rgb(eng.render(p, t.frames - 1, size, "16:9", None, t)),
                                       np.uint8).astype(float)
                seq = []
                for i in range(0, b + 1):
                    seq.append(np.frombuffer(eng.read_rgb(eng.render(p, i, size, "16:9", None, t)),
                                             np.uint8).astype(float))
                seam = np.abs(seq[0] - f_last).mean()
                normal = max(np.abs(seq[i + 1] - seq[i]).mean() for i in range(len(seq) - 1))
                self.assertLessEqual(seam, normal * 1.6 + 0.5, f"{kind}: seam {seam:.2f} vs step {normal:.2f}")
                self.assertEqual(eng.errors, {})


if __name__ == "__main__":
    unittest.main()

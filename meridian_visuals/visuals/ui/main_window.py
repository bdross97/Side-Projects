"""Main window: project, layers and presets (left), preview, transport and
audio (center), inspector for the selected layer (right)."""
from __future__ import annotations

import copy
import time
import traceback
from pathlib import Path

from PySide6.QtCore import QEvent, QObject, Qt, QTimer
from PySide6.QtGui import QAction, QImage, QKeySequence, QPixmap
from PySide6.QtWidgets import (QAbstractSpinBox, QApplication, QComboBox, QDoubleSpinBox,
                               QFileDialog, QFormLayout, QHBoxLayout, QInputDialog, QLabel,
                               QLineEdit, QListWidget, QListWidgetItem, QMainWindow, QMessageBox,
                               QPlainTextEdit, QPushButton, QScrollArea, QSizePolicy, QSlider,
                               QSplitter, QToolButton, QVBoxLayout, QWidget)

from .. import FPS, PROJECT_DIR, media
from .. import palette as palettes
from .. import project as proj
from ..audio import AudioPlayer, loop_frame, track_time
from ..feeds import PreviewFeeds
from ..packs import PACK_DEFAULTS
from ..render.engine import Engine
from ..schema import (AUDIO, EFFECT_GROUPS, EFFECTS, FOOTAGE, FORMATS, FRAMING, LAYER_COMMON,
                      OVERLAY, PACKS, PHOTO, generator_section, generators)
from ..timing import BAR_CHOICES, BPM_MAX, BPM_MIN
from .export_dialog import ExportDialog
from .mod_dialog import ModDialog
from .widgets import Meters, SectionBox, Swatches

GLOBAL = "__global__"
QUALITY = {"Low (480px, 15 fps)": (480, 15), "Medium (640px, 24 fps)": (640, 24),
           "High (960px, 30 fps)": (960, 30)}
MEDIA_DIR = Path.home() / "Desktop/Meridian Assets"
UNDO_LIMIT = 200
PALETTE_KEYS = {"palette_source", "palette_name", "palette_image", "palette_variation"}


def palette_hidden(values: dict) -> set[str]:
    """Which palette controls to hide for the chosen palette source."""
    src = values.get("palette_source")
    if src == "manual":
        return {"palette_name", "palette_image", "palette_variation"}
    if src == "pack":
        return {"palette_image"}
    return {"palette_name"}


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.resize(1560, 940)
        self.engine = Engine()
        self.feeds = PreviewFeeds()
        self.player = AudioPlayer()
        self.project = proj.new_project()
        self.path: Path | None = None
        self.modified = False
        self.selected = self.project["layers"][-1]["id"] if self.project["layers"] else GLOBAL
        self.last_media_dir = str(MEDIA_DIR if MEDIA_DIR.exists() else Path.home())
        self._collapsed: set = set()

        # Undo: snapshot the whole project before each edit. Repeated edits to
        # one control within 0.7s (a slider drag) collapse into one step.
        self.undo_stack: list[dict] = []
        self.redo_stack: list[dict] = []
        self._burst = QTimer(self, singleShot=True, interval=700)
        self._burst_key = None

        self.frame = 0.0
        self.playing = True
        self._origin = (time.perf_counter(), 0.0)
        self._last_render = 0.0
        self._dirty = True
        self._feeds_version = -1
        self._audio_version = -1
        self._clip_label: QLabel | None = None

        self._build_ui()
        self._build_menus()
        self._rebuild_all()

        self._tick_timer = QTimer(self, interval=10)
        self._tick_timer.timeout.connect(self._tick)
        self._tick_timer.start()
        QApplication.instance().installEventFilter(_SpaceToPlay(self))
        self.statusBar().showMessage(f"Rendering on {self.engine.renderer}", 6000)

    # ------------------------------------------------------------- layout ---

    def _build_ui(self):
        split = QSplitter(Qt.Horizontal)
        self.setCentralWidget(split)
        split.addWidget(self._build_left())
        split.addWidget(self._build_center())
        self.inspector = QScrollArea()
        self.inspector.setWidgetResizable(True)
        self.inspector.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        self.inspector.setMinimumWidth(440)
        split.addWidget(self.inspector)
        split.setSizes([330, 760, 450])
        split.setStretchFactor(1, 1)

    def _build_left(self) -> QWidget:
        left = QWidget()
        lv = QVBoxLayout(left)
        form = QFormLayout()
        self.name_edit = QLineEdit()
        self.name_edit.setToolTip("Used in export file names")
        self.name_edit.editingFinished.connect(
            lambda: self._set_project("name", self.name_edit.text().strip() or "untitled"))
        pack_row = QHBoxLayout()
        self.pack_combo = QComboBox()
        self.pack_combo.setSizeAdjustPolicy(QComboBox.AdjustToContents)
        for key, label in PACKS:
            self.pack_combo.addItem(label, key)
        self.pack_combo.currentIndexChanged.connect(
            lambda _i: self._set_project("pack", self.pack_combo.currentData()))
        pack_row.addWidget(self.pack_combo, 1)
        apply_pal = QToolButton()
        apply_pal.setText("Use pack colors")
        apply_pal.setToolTip("Point every generator and Palette effect at this pack's palette")
        apply_pal.clicked.connect(self._apply_pack_palette)
        pack_row.addWidget(apply_pal)
        self.bpm_spin = QDoubleSpinBox()
        self.bpm_spin.setRange(BPM_MIN, BPM_MAX)
        self.bpm_spin.setDecimals(1)
        self.bpm_spin.setKeyboardTracking(False)
        self.bpm_spin.valueChanged.connect(lambda v: self._set_project("bpm", float(v)))
        self.bars_combo = QComboBox()
        for b in BAR_CHOICES:
            self.bars_combo.addItem(f"{b} bars", b)
        self.bars_combo.currentIndexChanged.connect(
            lambda _i: self._set_project("bars", self.bars_combo.currentData()))
        self.timing_label = _note("")
        form.addRow("Name", self.name_edit)
        form.addRow("Style pack", pack_row)
        form.addRow("BPM", self.bpm_spin)
        form.addRow("Loop length", self.bars_combo)
        lv.addLayout(form)
        lv.addWidget(self.timing_label)

        lv.addWidget(_heading("Layers  (top draws over bottom)"))
        self.layer_list = QListWidget()
        self.layer_list.currentItemChanged.connect(self._on_select)
        self.layer_list.itemChanged.connect(self._on_item_changed)
        lv.addWidget(self.layer_list, 1)
        add_row = QHBoxLayout()
        for kind, label in (("footage", "+ Video"), ("photo", "+ Photo"),
                            ("generator", "+ Generator"), ("overlay", "+ Logo/text")):
            b = QPushButton(label)
            b.clicked.connect(lambda _c=False, k=kind: self._add_layer(k))
            add_row.addWidget(b)
        lv.addLayout(add_row)
        edit_row = QHBoxLayout()
        for label, tip, fn in (("Up", "Move layer up (draws over more)", lambda: self._move(1)),
                               ("Down", "Move layer down", lambda: self._move(-1)),
                               ("Duplicate", "Copy this layer", self._duplicate),
                               ("Delete", "Remove this layer", self._delete)):
            b = QPushButton(label)
            b.setToolTip(tip)
            b.clicked.connect(fn)
            edit_row.addWidget(b)
        lv.addLayout(edit_row)

        lv.addWidget(_heading("Presets"))
        self.preset_combo = QComboBox()
        self.preset_combo.setToolTip("Built-in looks for each pack, plus the ones you save")
        lv.addWidget(self.preset_combo)
        prow = QHBoxLayout()
        for label, tip, fn in (("Load", "Replace the layers with this preset (tempo/audio stay)",
                                self._preset_load),
                               ("Save as…", "Save the current layers as a preset", self._preset_save),
                               ("Duplicate", "Copy this preset so you can change it",
                                self._preset_duplicate),
                               ("Delete", "Delete one of your presets", self._preset_delete)):
            b = QPushButton(label)
            b.setToolTip(tip)
            b.clicked.connect(fn)
            prow.addWidget(b)
        lv.addLayout(prow)
        left.setMinimumWidth(330)
        return left

    def _build_center(self) -> QWidget:
        center = QWidget()
        cv = QVBoxLayout(center)
        self.preview = QLabel()
        self.preview.setAlignment(Qt.AlignCenter)
        self.preview.setMinimumSize(320, 240)
        self.preview.setSizePolicy(QSizePolicy.Ignored, QSizePolicy.Ignored)
        self.preview.setStyleSheet("background:#000;")
        cv.addWidget(self.preview, 1)

        tr = QHBoxLayout()
        self.play_btn = QPushButton("Pause")
        self.play_btn.setFixedWidth(70)
        self.play_btn.clicked.connect(self._toggle_play)
        tr.addWidget(self.play_btn)
        self.scrub = QSlider(Qt.Horizontal)
        self.scrub.sliderMoved.connect(self._scrub_to)
        self.scrub.sliderPressed.connect(lambda: self._scrub_to(self.scrub.value()))
        tr.addWidget(self.scrub, 1)
        self.pos_label = QLabel()
        self.pos_label.setMinimumWidth(210)
        tr.addWidget(self.pos_label)
        cv.addLayout(tr)

        # Audio row
        ar = QHBoxLayout()
        ar.addWidget(QLabel("Audio"))
        self.audio_name = QLineEdit()
        self.audio_name.setReadOnly(True)
        self.audio_name.setPlaceholderText("No track: choose an MP3 / WAV to hear it with the loop")
        ar.addWidget(self.audio_name, 1)
        b = QPushButton("Choose…")
        b.clicked.connect(self._choose_audio)
        ar.addWidget(b)
        b = QPushButton("Clear")
        b.clicked.connect(lambda: self._set_audio("source", ""))
        ar.addWidget(b)
        ar.addWidget(QLabel("Bar 1 at"))
        self.offset_spin = QDoubleSpinBox()
        self.offset_spin.setRange(0, 3600)
        self.offset_spin.setDecimals(2)
        self.offset_spin.setSuffix(" s")
        self.offset_spin.setKeyboardTracking(False)
        self.offset_spin.setToolTip(AUDIO.params[1].help)
        self.offset_spin.valueChanged.connect(lambda v: self._set_audio("offset", float(v)))
        ar.addWidget(self.offset_spin)
        b = QToolButton()
        b.setText("Set to now")
        b.setToolTip("Make the moment you're hearing bar 1. Pause right on a downbeat "
                     "(e.g. the drop), then click.")
        b.clicked.connect(self._offset_from_playhead)
        ar.addWidget(b)
        self.volume = QSlider(Qt.Horizontal)
        self.volume.setRange(0, 100)
        self.volume.setFixedWidth(80)
        self.volume.setToolTip("Preview volume")
        self.volume.valueChanged.connect(lambda v: self._set_audio("volume", v / 100))
        ar.addWidget(self.volume)
        cv.addLayout(ar)
        ar2 = QHBoxLayout()
        self.audio_status = _note("")
        ar2.addWidget(self.audio_status, 1)
        for label, tip, fn in (
                ("Detect BPM + beat", "Measure the track's tempo and put bar 1 on a beat",
                 self._detect_tempo),
                ("◀ 1 beat", "Move bar 1 one beat earlier (if the visuals' bar 1 isn't the "
                             "track's downbeat)", lambda: self._nudge_beats(-1)),
                ("1 beat ▶", "Move bar 1 one beat later", lambda: self._nudge_beats(1))):
            b = QToolButton()
            b.setText(label)
            b.setToolTip(tip)
            b.clicked.connect(lambda _c=False, fn=fn: fn())
            ar2.addWidget(b)
        self.meters = Meters()
        ar2.addWidget(self.meters)
        cv.addLayout(ar2)

        opts = QHBoxLayout()
        opts.addWidget(QLabel("Preview format"))
        self.format_combo = QComboBox()
        for key, fmt in FORMATS.items():
            self.format_combo.addItem(fmt.label, key)
        self.format_combo.currentIndexChanged.connect(self._on_format)
        opts.addWidget(self.format_combo)
        opts.addWidget(QLabel("Quality"))
        self.quality_combo = QComboBox()
        self.quality_combo.addItems(list(QUALITY))
        self.quality_combo.setCurrentIndex(1)
        self.quality_combo.currentIndexChanged.connect(lambda _i: self._mark_dirty())
        opts.addWidget(self.quality_combo)
        opts.addStretch(1)
        export_btn = QPushButton("Export…")
        export_btn.clicked.connect(self._export)
        opts.addWidget(export_btn)
        cv.addLayout(opts)
        return center

    def _build_menus(self):
        def act(menu, text, shortcut, fn):
            a = QAction(text, self)
            if shortcut:
                a.setShortcut(QKeySequence(shortcut))
            a.triggered.connect(fn)
            menu.addAction(a)
            return a
        m = self.menuBar().addMenu("File")
        act(m, "New", QKeySequence.New, self._new)
        act(m, "Open…", QKeySequence.Open, self._open)
        act(m, "Save", QKeySequence.Save, self._save)
        act(m, "Save As…", QKeySequence.SaveAs, self._save_as)
        m.addSeparator()
        act(m, "Export…", "Ctrl+E", self._export)
        m = self.menuBar().addMenu("Edit")
        act(m, "Undo", QKeySequence.Undo, self._undo)
        act(m, "Redo", QKeySequence.Redo, self._redo)
        tb = self.addToolBar("Main")
        tb.setMovable(False)
        for label, fn in (("New", self._new), ("Open", self._open), ("Save", self._save),
                          ("Undo", self._undo), ("Redo", self._redo), ("Export", self._export)):
            tb.addAction(label, fn)

    # ------------------------------------------------------------- state ---

    def _layer(self, layer_id: str | None = None) -> dict | None:
        lid = layer_id or self.selected
        return next((l for l in self.project["layers"] if l["id"] == lid), None)

    def _timing(self):
        return proj.timing(self.project)

    def _aspect(self) -> str:
        return FORMATS[self.project["preview_format"]].aspect

    def _checkpoint(self, merge_key=None):
        """Call before changing the project. Repeated edits to the same
        control in quick succession (merge_key matches) share one undo step."""
        if merge_key is None or not self._burst.isActive() or merge_key != self._burst_key:
            self.undo_stack.append(copy.deepcopy(self.project))
            del self.undo_stack[:-UNDO_LIMIT]
            self.redo_stack.clear()
        self._burst_key = merge_key
        if merge_key is None:
            self._burst.stop()
        else:
            self._burst.start()
        self._set_modified(True)
        self._mark_dirty()

    def _set_modified(self, value: bool):
        self.modified = value
        name = self.path.stem if self.path else self.project["name"]
        self.setWindowTitle(f"{name}{' •' if value else ''}  —  meridian visuals")

    def _mark_dirty(self):
        self._dirty = True

    def _undo(self):
        self._swap(self.undo_stack, self.redo_stack)

    def _redo(self):
        self._swap(self.redo_stack, self.undo_stack)

    def _swap(self, src: list, dst: list):
        self._burst.stop()
        if not src:
            return
        old_audio = self.project["audio"]["source"]
        dst.append(copy.deepcopy(self.project))
        self.project = src.pop()
        if not self._layer() and self.selected != GLOBAL:
            self.selected = self.project["layers"][-1]["id"] if self.project["layers"] else GLOBAL
        if self.project["audio"]["source"] != old_audio:
            self.player.load(self.project["audio"]["source"])
        self._set_modified(True)
        self._mark_dirty()
        self._rebuild_all()

    def _set_project(self, key, value):
        if self.project.get(key) == value:
            return
        self._checkpoint(merge_key=("project", key) if key == "bpm" else None)
        self.project[key] = value
        self._refresh_timing()
        if key == "name":
            self._set_modified(True)

    # ------------------------------------------------------------- audio ---

    def _choose_audio(self):
        path, _ = QFileDialog.getOpenFileName(self, "Choose a track", self.last_media_dir,
                                              AUDIO.params[0].file_filter)
        if path:
            self.last_media_dir = str(Path(path).parent)
            self._set_audio("source", path)

    def _set_audio(self, key, value):
        a = self.project["audio"]
        if a.get(key) == value:
            return
        self._checkpoint(merge_key=None if key == "source" else ("audio", key))
        a[key] = value
        if key == "source":
            self.player.load(value)
        if key == "volume":
            self.player.volume = value
        self._refresh_audio_row()

    def _offset_from_playhead(self):
        if self.player.ready:
            self._set_audio("offset", round(self.player.position(), 3))
            self.offset_spin.blockSignals(True)
            self.offset_spin.setValue(self.project["audio"]["offset"])
            self.offset_spin.blockSignals(False)

    def _refresh_audio_row(self):
        a = self.project["audio"]
        for w in (self.offset_spin, self.volume):
            w.blockSignals(True)
        self.audio_name.setText(Path(a["source"]).name if a["source"] else "")
        self.audio_name.setToolTip(a["source"])
        self.offset_spin.setValue(a["offset"])
        self.volume.setValue(round(a["volume"] * 100))
        for w in (self.offset_spin, self.volume):
            w.blockSignals(False)
        self.player.volume = a["volume"]
        st = self.player.status
        if not a["source"]:
            text = ""
        elif st == "loading":
            text = "Loading track…"
        elif st == "analyzing":
            text = "Analyzing the track (kick, mids, highs, hits, tempo)…"
        elif st == "ready" and self.player.track:
            d = self.player.track.duration
            text = (f"{int(d // 60)}:{int(d % 60):02d} loaded · playing at {self.project['bpm']:g} BPM "
                    f"· bar 1 at {self.project['audio']['offset']:.2f}s")
        else:
            text = st
        self.audio_status.setText(text)

    def _detect_tempo(self):
        f = self.player.features
        if f is None:
            self.statusBar().showMessage("Load a track first (and wait for analysis)", 4000)
            return
        bpm = f.bpm
        while bpm < BPM_MIN:
            bpm *= 2
        while bpm > BPM_MAX:
            bpm /= 2
        self._checkpoint()
        self.project["bpm"] = round(bpm, 1)
        self.project["audio"]["offset"] = round(f.beat_offset, 3)
        self._rebuild_all()
        self.statusBar().showMessage(
            f"Detected {bpm:g} BPM, first beat at {f.beat_offset:.2f}s. If bar 1 lands on the "
            f"wrong beat, use the beat buttons, or 'Set to now' on the drop.", 9000)

    def _nudge_beats(self, n: int):
        beat = 60.0 / self.project["bpm"]
        off = self.project["audio"]["offset"] + n * beat
        if off < 0:
            off += 4 * beat
        self._set_audio("offset", round(off, 3))
        self._refresh_audio_row()

    def _edit_mod(self, get):
        """Open the 'make it move' dialog for one control of the dict `get()`."""
        def edit(p, spec):
            def apply(new_spec):
                mods = dict(get().get("mods") or {})
                if new_spec is None:
                    mods.pop(p.key, None)
                else:
                    mods[p.key] = new_spec
                self._checkpoint(merge_key=("mod", self.selected, id(get), p.key))
                get()["mods"] = mods
            dlg = ModDialog(p, spec, apply, has_audio=self.player.features is not None, parent=self)
            dlg.exec()
            return dlg.result_spec
        return edit

    def _melt_photo(self, layer_id: str):
        layer = self._layer(layer_id)
        if any(e["type"] == "melt" for e in layer["effects"]):
            self.statusBar().showMessage("This photo already has Melt & smudge", 4000)
            return
        self._checkpoint()
        layer["effects"].insert(0, proj.new_effect("melt", self.project["pack"]))
        layer["params"]["motion"] = "still"       # so it molds back to exactly the same picture
        QTimer.singleShot(0, self._rebuild_inspector)

    def _make_room(self, overlay_id: str):
        """Add 'Around the logo' to every visible layer under this logo."""
        layers = self.project["layers"]
        idx = next(i for i, l in enumerate(layers) if l["id"] == overlay_id)
        targets = [l for l in layers[:idx] if l["visible"] and l["type"] != "overlay"
                   and not any(e["type"] == "logo_space" for e in l["effects"])]
        if not targets:
            self.statusBar().showMessage("Every layer under this logo already makes room for it", 4000)
            return
        self._checkpoint()
        for l in targets:
            l["effects"].append(proj.new_effect("logo_space", self.project["pack"]))
        self.statusBar().showMessage(f"Added 'Around the logo' to {len(targets)} layer(s) below. "
                                     f"Tune it in each layer's effects.", 6000)

    def _track_window(self, t):
        """(Features, where this pass of the loop starts in the track, loop length)."""
        if not self._audio_active() or self.player.features is None:
            return None
        offset = self.project["audio"]["offset"]
        loop_s = t.beats * 60.0 / self.project["bpm"]
        into_loop = self.frame / t.frames * loop_s
        n = round((self.player.position() - offset - into_loop) / loop_s)
        return self.player.features, offset + n * loop_s, loop_s

    def _audio_active(self) -> bool:
        return self.player.ready and bool(self.project["audio"]["source"])

    def _sync_audio_to_frame(self):
        a, t = self.project["audio"], self._timing()
        self.player.seek(track_time(self.frame, self.player.position(), a["offset"],
                                    self.project["bpm"], t.beats, t.frames))

    # ----------------------------------------------------------- rebuild ---

    def _rebuild_all(self):
        p = self.project
        for w in (self.name_edit, self.pack_combo, self.bpm_spin, self.bars_combo, self.format_combo):
            w.blockSignals(True)
        self.name_edit.setText(p["name"])
        self.pack_combo.setCurrentIndex(self.pack_combo.findData(p["pack"]))
        self.bpm_spin.setValue(p["bpm"])
        self.bars_combo.setCurrentIndex(self.bars_combo.findData(p["bars"]))
        self.format_combo.setCurrentIndex(self.format_combo.findData(p["preview_format"]))
        for w in (self.name_edit, self.pack_combo, self.bpm_spin, self.bars_combo, self.format_combo):
            w.blockSignals(False)
        self._refresh_timing()
        self._refresh_audio_row()
        self._rebuild_layers()
        self._rebuild_presets()
        self._rebuild_inspector()

    def _refresh_timing(self):
        t = self._timing()
        self.timing_label.setText(t.describe())
        self.scrub.setRange(0, t.frames - 1)
        self.frame %= t.frames
        self._mark_dirty()

    def _rebuild_layers(self):
        lw = self.layer_list
        lw.blockSignals(True)
        lw.clear()
        g = QListWidgetItem("Global effects (whole frame)")
        g.setData(Qt.UserRole, GLOBAL)
        lw.addItem(g)
        for layer in reversed(self.project["layers"]):
            it = QListWidgetItem(layer["name"])
            it.setData(Qt.UserRole, layer["id"])
            it.setFlags(it.flags() | Qt.ItemIsUserCheckable | Qt.ItemIsEditable)
            it.setCheckState(Qt.Checked if layer["visible"] else Qt.Unchecked)
            it.setToolTip("Tick to show/hide. Double-click to rename.")
            lw.addItem(it)
        for i in range(lw.count()):
            if lw.item(i).data(Qt.UserRole) == self.selected:
                lw.setCurrentRow(i)
        lw.blockSignals(False)

    def _rebuild_inspector(self):
        scroll = self.inspector.verticalScrollBar().value()
        old = self.inspector.takeWidget()
        if old:
            old.deleteLater()
        self._clip_label = None
        body = QWidget()
        v = QVBoxLayout(body)
        v.setSpacing(10)
        if self.selected == GLOBAL:
            v.addWidget(_heading("Global effects"))
            v.addWidget(_note("Applied, top to bottom, to the whole frame after all layers "
                              "are stacked."))
            self._effects_ui(v, lambda: self.project["global_effects"], "global")
        else:
            layer = self._layer()
            if layer:
                self._layer_inspector(layer, v)
        v.addStretch(1)
        self.inspector.setWidget(body)
        QTimer.singleShot(0, lambda: self.inspector.verticalScrollBar().setValue(scroll))

    def _layer_inspector(self, layer: dict, v: QVBoxLayout):
        lid = layer["id"]
        L = lambda: self._layer(lid)
        kind = layer["type"]
        if kind in ("footage", "photo"):
            section = FOOTAGE if kind == "footage" else PHOTO
            v.addWidget(self._box(section, lambda: L()["params"], rebuild_on={"source"}))
            if kind == "footage":
                self._clip_label = _note("")
                v.addWidget(self._clip_label)
                self._update_clip_label()
            aspect = self._aspect()
            v.addWidget(self._box(
                FRAMING, lambda: L()["framing"][self._aspect()], title=f"Framing ({aspect})",
                note="Saved separately per aspect. Switch 'Preview format' to frame "
                     "other shapes, e.g. 9:16 for Reels."))
            if kind == "photo":
                melt = QPushButton("Melt this photo")
                melt.setToolTip("The photo smears out along swirling paths and molds back along "
                                "the same paths, surging on each pulse of the music")
                melt.clicked.connect(lambda _c=False: self._melt_photo(lid))
                v.addWidget(melt)
        elif kind == "generator":
            p = layer["params"]
            colors = palettes.resolve(p)
            v.addWidget(self._box(generator_section(), lambda: L()["params"],
                                  rebuild_on={"shader"} | PALETTE_KEYS,
                                  hidden=palette_hidden(p),
                                  footer=self._palette_footer(colors, lid)))
            gen = generators()[p["shader"]]
            hidden = {q.key for q in gen.section.params if q.kind == "color"} if colors else set()
            v.addWidget(self._box(gen.section,
                                  lambda: L()["params"]["shader_params"][L()["params"]["shader"]],
                                  title=f"{gen.name} settings", hidden=hidden,
                                  note="Colors come from the palette above." if colors else ""))
            if lid in self.engine.errors:
                err = QPlainTextEdit(self.engine.errors[lid])
                err.setReadOnly(True)
                v.addWidget(err)
        elif kind == "overlay":
            mode = layer["params"]["mode"]
            hidden = {"text", "font", "color"} if mode == "image" else {"source", "anchor"}
            v.addWidget(self._box(OVERLAY, lambda: L()["params"], rebuild_on={"mode"},
                                  hidden=hidden))
            room = QPushButton("Make room for this logo")
            room.setToolTip("Layers underneath bend, ripple and calm down around the logo so it "
                            "stays readable (adds the 'Around the logo' effect to them)")
            room.clicked.connect(lambda _c=False: self._make_room(lid))
            v.addWidget(room)
        v.addWidget(self._box(LAYER_COMMON, lambda: L()["layer"]))
        v.addWidget(_heading("Layer effects"))
        self._effects_ui(v, lambda: L()["effects"], lid)

    def _palette_footer(self, colors, layer_id) -> QWidget | None:
        if not colors:
            return None
        w = QWidget()
        h = QHBoxLayout(w)
        h.setContentsMargins(0, 4, 0, 0)
        h.addWidget(Swatches(colors), 1)
        if layer_id:
            b = QToolButton()
            b.setText("Copy to my colors")
            b.setToolTip("Switch to manual colors, starting from this palette, so you can tweak them")
            b.clicked.connect(lambda: self._bake_palette(layer_id))
            h.addWidget(b)
        return w

    def _bake_palette(self, layer_id):
        layer = self._layer(layer_id)
        colors = palettes.resolve(layer["params"])
        if not colors:
            return
        self._checkpoint()
        gen = generators()[layer["params"]["shader"]]
        keys = [q.key for q in gen.section.params if q.kind == "color"]
        layer["params"]["shader_params"][gen.key].update(zip(keys, palettes.assign(colors, len(keys))))
        layer["params"]["palette_source"] = "manual"
        QTimer.singleShot(0, self._rebuild_inspector)

    def _effects_ui(self, v: QVBoxLayout, get_list, owner: str):
        effects = get_list()
        if not effects:
            v.addWidget(_note("No effects yet. Effects run top to bottom."))
        for fx in effects:
            fid = fx["id"]
            get = lambda fid=fid: next(e for e in get_list() if e["id"] == fid)
            hidden, footer, note, rebuild = set(), None, "", frozenset()
            if fx["type"] == "palette":
                hidden = palette_hidden(fx)
                footer = self._palette_footer(palettes.resolve(fx), None)
                rebuild = PALETTE_KEYS
            elif fx["type"] == "melt":
                rebuild = frozenset({"drive"})
                if fx["drive"] != "beat":
                    hidden = {"pulse_rate"}
                    if self.player.features is None:
                        note = "No track loaded yet, so it's pulsing on the beat grid."
            v.addWidget(self._box(
                EFFECTS[fx["type"]], get, hidden=hidden, footer=footer, note=note,
                rebuild_on=rebuild,
                collapse_key=fid,
                extra_buttons=[("↑", "Move up (runs earlier)", lambda f=fid: self._fx_move(get_list, f, -1)),
                               ("↓", "Move down (runs later)", lambda f=fid: self._fx_move(get_list, f, 1)),
                               ("✕", "Remove effect", lambda f=fid: self._fx_remove(get_list, f))]))
        row = QHBoxLayout()
        combo = QComboBox()
        for heading, keys in EFFECT_GROUPS:
            combo.addItem(f"— {heading} —")
            combo.model().item(combo.count() - 1).setEnabled(False)
            for key in keys:
                combo.addItem("   " + EFFECTS[key].title, key)
        combo.setCurrentIndex(1)
        row.addWidget(combo, 1)
        add = QPushButton("Add effect")
        add.clicked.connect(lambda: combo.currentData() and self._fx_add(get_list, combo.currentData()))
        row.addWidget(add)
        holder = QWidget()
        holder.setLayout(row)
        v.addWidget(holder)

    def _fx_add(self, get_list, kind):
        self._checkpoint()
        get_list().append(proj.new_effect(kind, self.project["pack"]))
        QTimer.singleShot(0, self._rebuild_inspector)

    def _fx_move(self, get_list, fid, d):
        lst = get_list()
        i = next(i for i, e in enumerate(lst) if e["id"] == fid)
        j = i + d
        if 0 <= j < len(lst):
            self._checkpoint()
            lst[i], lst[j] = lst[j], lst[i]
            QTimer.singleShot(0, self._rebuild_inspector)

    def _fx_remove(self, get_list, fid):
        self._checkpoint()
        lst = get_list()
        lst[:] = [e for e in lst if e["id"] != fid]
        QTimer.singleShot(0, self._rebuild_inspector)

    def _box(self, section, get, title=None, rebuild_on=frozenset(), hidden=frozenset(),
             note="", footer=None, extra_buttons=(), collapse_key=None):
        def on_change(key, value):
            if get().get(key) == value:
                return
            merge = None if key in rebuild_on else (self.selected, section.key, title, key,
                                                    collapse_key)
            self._checkpoint(merge_key=merge)
            get()[key] = value
            if key in rebuild_on:
                self._after_structural_change(key, value)

        def on_replace(values):
            self._checkpoint()
            get().update(values)
            QTimer.singleShot(0, self._rebuild_inspector)

        ckey = collapse_key or (self.selected, section.key, title)

        def on_collapse(c):
            (self._collapsed.add if c else self._collapsed.discard)(ckey)

        return SectionBox(section, get, on_change, on_replace, title=title, hidden=hidden,
                          start_dir=lambda: self.last_media_dir, note=note, footer=footer,
                          extra_buttons=extra_buttons, collapsed=ckey in self._collapsed,
                          on_collapse=on_collapse, edit_mod=self._edit_mod(get))

    def _after_structural_change(self, key, value):
        layer = self._layer()
        if layer is not None:
            idx = self.project["layers"].index(layer)
            self.project["layers"][idx] = proj.normalize_layer(layer)
            if key == "shader":
                gens = generators()
                auto_names = {g.name for g in gens.values()} | {"Generator"}
                if layer["name"] in auto_names:
                    self.project["layers"][idx]["name"] = gens[value].name
                    QTimer.singleShot(0, self._rebuild_layers)
            if key in ("source", "palette_image") and value:
                self.last_media_dir = str(Path(value).parent)
            if key == "source" and value:
                if layer["type"] == "footage":
                    self.feeds.request(value)
                if layer["name"] in ("Footage", "Photo", "Video"):
                    self.project["layers"][idx]["name"] = Path(value).stem
                    QTimer.singleShot(0, self._rebuild_layers)
        elif key == "palette_image" and value:
            self.last_media_dir = str(Path(value).parent)
        QTimer.singleShot(0, self._rebuild_inspector)

    def _update_clip_label(self):
        if self._clip_label is None:
            return
        layer = self._layer()
        if not layer or layer["type"] != "footage":
            return
        src = layer["params"]["source"]
        if not src:
            self._clip_label.setText("Choose a video file to start.")
            return
        if not Path(src).exists():
            self._clip_label.setText(f"File not found: {src}")
            return
        try:
            info = media.probe(src)
        except Exception as e:
            self._clip_label.setText(f"Could not read this file: {e}")
            return
        lines = [f"{info.width}x{info.height} · {info.fps:.2f} fps · {info.duration:.1f}s"]
        if info.fps >= 100:
            lines.append(f"High frame rate: speed {30 / info.fps:.2f} plays every frame "
                         f"({info.fps / 30:.0f}x smooth slow motion).")
        if info.hdr:
            lines.append("HDR clip: colors will look flat. Use the Color effect to add "
                         "contrast/saturation for now (see README).")
        status = self.feeds.status.get(src)
        if status == "pending":
            lines.append("Making a preview copy (one-time)…")
        elif status and status != "ready":
            lines.append(status)
        warning = media.plan(layer["params"], info, self._timing()).warning
        if warning:
            lines.append("⚠ " + warning)
        self._clip_label.setText("\n".join(lines))

    # ------------------------------------------------------------ layers ---

    def _on_select(self, cur, _prev):
        if cur is None:
            return
        self.selected = cur.data(Qt.UserRole)
        self._rebuild_inspector()

    def _on_item_changed(self, item: QListWidgetItem):
        layer = self._layer(item.data(Qt.UserRole))
        if not layer:
            return
        visible = item.checkState() == Qt.Checked
        name = item.text().strip() or layer["name"]
        if visible != layer["visible"] or name != layer["name"]:
            self._checkpoint()
            layer["visible"], layer["name"] = visible, name

    def _add_layer(self, kind: str):
        self._checkpoint()
        layer = proj.new_layer(kind, self.project["pack"])
        idx = len(self.project["layers"])
        cur = self._layer()
        if cur is not None:
            idx = self.project["layers"].index(cur) + 1
        self.project["layers"].insert(idx, layer)
        self.selected = layer["id"]
        self._rebuild_layers()
        self._rebuild_inspector()

    def _move(self, direction: int):
        layer = self._layer()
        if not layer:
            return
        layers = self.project["layers"]
        i = layers.index(layer)
        j = i + direction
        if 0 <= j < len(layers):
            self._checkpoint()
            layers[i], layers[j] = layers[j], layers[i]
            self._rebuild_layers()

    def _duplicate(self):
        layer = self._layer()
        if not layer:
            return
        self._checkpoint()
        dup = copy.deepcopy(layer)
        dup["id"] = proj.new_layer(layer["type"])["id"]
        dup["name"] = layer["name"] + " copy"
        for fx in dup["effects"]:
            fx["id"] = proj.new_effect(fx["type"])["id"]
        self.project["layers"].insert(self.project["layers"].index(layer) + 1, dup)
        self.selected = dup["id"]
        self._rebuild_layers()
        self._rebuild_inspector()

    def _delete(self):
        layer = self._layer()
        if not layer:
            return
        self._checkpoint()
        i = self.project["layers"].index(layer)
        self.project["layers"].remove(layer)
        rest = self.project["layers"]
        self.selected = rest[max(0, i - 1)]["id"] if rest else GLOBAL
        self._rebuild_layers()
        self._rebuild_inspector()

    def _apply_pack_palette(self):
        pack = self.project["pack"]
        name = PACK_DEFAULTS[pack]["palette"]
        self._checkpoint()
        for layer in self.project["layers"]:
            if layer["type"] == "generator":
                layer["params"].update(palette_source="pack", palette_name=name)
            for fx in layer["effects"]:
                if fx["type"] == "palette":
                    fx.update(palette_source="pack", palette_name=name)
        for fx in self.project["global_effects"]:
            if fx["type"] == "palette":
                fx.update(palette_source="pack", palette_name=name)
        self._rebuild_inspector()
        self.statusBar().showMessage(f"Using the '{name}' palette everywhere", 4000)

    # ----------------------------------------------------------- presets ---

    def _rebuild_presets(self, select: Path | None = None):
        self.preset_combo.clear()
        self._presets = proj.list_presets()
        for p in self._presets:
            pack = dict(PACKS)[p["pack"]] if p["pack"] in dict(PACKS) else p["pack"]
            self.preset_combo.addItem(f"{p['name']}   ·  {pack}{'' if p['builtin'] else '  (mine)'}",
                                      str(p["path"]))
        if select:
            self.preset_combo.setCurrentIndex(self.preset_combo.findData(str(select)))

    def _current_preset(self) -> dict | None:
        path = self.preset_combo.currentData()
        return next((p for p in self._presets if str(p["path"]) == path), None)

    def _preset_load(self):
        p = self._current_preset()
        if not p:
            return
        self._checkpoint()
        self.project = proj.apply_preset(self.project, p["path"])
        self.selected = self.project["layers"][-1]["id"] if self.project["layers"] else GLOBAL
        for layer in self.project["layers"]:
            if layer["type"] == "footage" and layer["params"]["source"]:
                self.feeds.request(layer["params"]["source"])
        self._rebuild_all()

    def _ask_name(self, title: str, default: str) -> str | None:
        name, ok = QInputDialog.getText(self, title, "Preset name:", text=default)
        name = name.strip()
        if not ok or not name:
            return None
        target = proj.USER_PRESET_DIR / f"{proj.slug(self.project['pack'])}__{proj.slug(name)}.json"
        if target.exists() and QMessageBox.question(
                self, "Replace preset?", f"You already have a preset called '{name}'. Replace it?"
        ) != QMessageBox.Yes:
            return None
        return name

    def _preset_save(self):
        name = self._ask_name("Save preset", self.project["name"])
        if name:
            path = proj.save_preset(self.project, name)
            self._rebuild_presets(select=path)
            self.statusBar().showMessage(f"Saved preset '{name}'", 3000)

    def _preset_duplicate(self):
        p = self._current_preset()
        if not p:
            return
        name = self._ask_name("Duplicate preset", p["name"] + " copy")
        if name:
            data = proj.apply_preset(self.project, p["path"])
            path = proj.save_preset(data, name)
            self._rebuild_presets(select=path)

    def _preset_delete(self):
        p = self._current_preset()
        if not p:
            return
        if p["builtin"]:
            QMessageBox.information(self, "Built-in preset",
                                    "Built-in presets can't be deleted. Duplicate one to make "
                                    "your own version.")
            return
        if QMessageBox.question(self, "Delete preset", f"Delete '{p['name']}'?") == QMessageBox.Yes:
            Path(p["path"]).unlink(missing_ok=True)
            self._rebuild_presets()

    # ----------------------------------------------------------- preview ---

    def _on_format(self, _i):
        key = self.format_combo.currentData()
        if key != self.project["preview_format"]:
            self.project["preview_format"] = key   # a view setting: not an undo step
            self._mark_dirty()
            self._rebuild_inspector()

    def _toggle_play(self):
        self.playing = not self.playing
        self._origin = (time.perf_counter(), self.frame)
        self.play_btn.setText("Pause" if self.playing else "Play")
        if self._audio_active():
            if self.playing:
                self._sync_audio_to_frame()
                self.player.play()
            else:
                self.player.pause()

    def _scrub_to(self, value):
        self.frame = float(value)
        self._origin = (time.perf_counter(), self.frame)
        if self._audio_active():
            self._sync_audio_to_frame()
        self._mark_dirty()

    def _preview_size(self) -> tuple[int, int]:
        fmt = FORMATS[self.project["preview_format"]]
        long_side, _ = QUALITY[self.quality_combo.currentText()]
        s = long_side / max(fmt.width, fmt.height)
        return (max(2, round(fmt.width * s / 2) * 2), max(2, round(fmt.height * s / 2) * 2))

    def _tick(self):
        now = time.perf_counter()
        t = self._timing()
        _, fps = QUALITY[self.quality_combo.currentText()]
        if self.feeds.version != self._feeds_version:
            self._feeds_version = self.feeds.version
            self._update_clip_label()
            self._dirty = True
        if self.player.version != self._audio_version:
            self._audio_version = self.player.version
            self._refresh_audio_row()
            if self._audio_active() and self.playing:
                self._sync_audio_to_frame()
                self.player.play()
        audio = self._audio_active() and self.playing
        if self.playing:
            if audio:   # the music is the clock
                a = self.project["audio"]
                self.frame = loop_frame(self.player.position(), a["offset"], self.project["bpm"],
                                        t.beats, t.frames)
            else:
                self.frame = (self._origin[1] + (now - self._origin[0]) * FPS) % t.frames
            due = now - self._last_render >= 1.0 / fps
        else:
            due = False
        if not (due or self._dirty):
            return
        self._last_render = now
        self._dirty = False
        size = self._preview_size()
        try:
            with self.engine.ctx:
                levels = self.player.levels() if self._audio_active() else None
                final = self.engine.render(self.project, self.frame, size, self._aspect(),
                                           self.feeds, t, levels, self._track_window(t))
                data = self.engine.read_rgb(final)
        except Exception as e:
            traceback.print_exc()
            self.statusBar().showMessage(f"Preview error: {e}", 5000)
            return
        self.meters.set_values(levels)
        img = QImage(data, size[0], size[1], size[0] * 3, QImage.Format_RGB888).copy()
        pix = QPixmap.fromImage(img).scaled(self.preview.size(), Qt.KeepAspectRatio,
                                            Qt.SmoothTransformation)
        self.preview.setPixmap(pix)
        self.scrub.blockSignals(True)
        self.scrub.setValue(int(self.frame))
        self.scrub.blockSignals(False)
        beat = t.beat_position(self.frame)
        text = f"bar {int(beat // 4) + 1}/{t.bars}  ·  beat {int(beat % 4) + 1}"
        if self._audio_active():
            pos = self.player.position()
            text += f"  ·  track {int(pos // 60)}:{pos % 60:04.1f}"
        self.pos_label.setText(text)
        if self.selected in self.engine.errors or "global" in self.engine.errors:
            self.statusBar().showMessage("Shader error (see inspector / terminal)", 2000)

    # -------------------------------------------------------------- files ---

    def _confirm_discard(self) -> bool:
        if not self.modified:
            return True
        r = QMessageBox.question(self, "Unsaved changes", "Save changes to this project first?",
                                 QMessageBox.Save | QMessageBox.Discard | QMessageBox.Cancel)
        if r == QMessageBox.Save:
            return self._save()
        return r == QMessageBox.Discard

    def _load_project(self, project: dict, path: Path | None):
        self.project = project
        self.path = path
        self.undo_stack.clear()
        self.redo_stack.clear()
        self.selected = project["layers"][-1]["id"] if project["layers"] else GLOBAL
        self.frame = 0.0
        self._origin = (time.perf_counter(), 0.0)
        for layer in project["layers"]:
            if layer["type"] == "footage" and layer["params"]["source"]:
                self.feeds.request(layer["params"]["source"])
        self.player.load(project["audio"]["source"])
        self._set_modified(False)
        self._rebuild_all()

    def _new(self):
        if self._confirm_discard():
            self._load_project(proj.new_project(self.project["pack"]), None)

    def _open(self):
        if not self._confirm_discard():
            return
        path, _ = QFileDialog.getOpenFileName(self, "Open project", str(PROJECT_DIR),
                                              "Visuals project (*.json)")
        if path:
            try:
                self._load_project(proj.load(path), Path(path))
            except Exception as e:
                QMessageBox.warning(self, "Open failed", f"Couldn't open that project:\n{e}")

    def _save(self) -> bool:
        if self.path is None:
            return self._save_as()
        proj.save(self.project, self.path)
        self._set_modified(False)
        self.statusBar().showMessage(f"Saved {self.path.name}", 3000)
        return True

    def _save_as(self) -> bool:
        PROJECT_DIR.mkdir(exist_ok=True)
        default = PROJECT_DIR / f"{proj.slug(self.project['name'])}.json"
        path, _ = QFileDialog.getSaveFileName(self, "Save project", str(default),
                                              "Visuals project (*.json)")
        if not path:
            return False
        self.path = Path(path)
        return self._save()

    def _export(self):
        dlg = ExportDialog(copy.deepcopy(self.project), self)
        dlg.exec()
        # Remember chosen formats/folder for next time (not an undo step).
        self.project["export"] = dlg.project["export"]

    def closeEvent(self, e):
        if self._confirm_discard():
            self.player.stop_stream()
            e.accept()
        else:
            e.ignore()


class _SpaceToPlay(QObject):
    """Space toggles play/pause unless you're typing in a text/number box."""

    def __init__(self, win: MainWindow):
        super().__init__(win)
        self.win = win

    def eventFilter(self, obj, ev):
        if ev.type() == QEvent.KeyPress and ev.key() == Qt.Key_Space and not ev.isAutoRepeat():
            focus = QApplication.focusWidget()
            if not isinstance(focus, (QLineEdit, QPlainTextEdit, QAbstractSpinBox)) \
                    and self.win.isActiveWindow():
                self.win._toggle_play()
                return True
        return False


def _heading(text: str) -> QLabel:
    lbl = QLabel(text)
    lbl.setObjectName("heading")
    return lbl


def _note(text: str) -> QLabel:
    lbl = QLabel(text)
    lbl.setObjectName("note")
    lbl.setWordWrap(True)
    return lbl

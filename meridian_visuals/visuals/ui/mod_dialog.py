"""Dialog to make one control move by itself (a modulator)."""
from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (QComboBox, QDialog, QFormLayout, QHBoxLayout, QLabel, QPushButton,
                               QSlider, QSpinBox, QVBoxLayout)

from ..mods import AUDIO_SOURCES, DEFAULT, SHAPES, TEMPO_SOURCES, normalize_mod
from ..params import Param


class ModDialog(QDialog):
    """Edits apply live (the preview keeps playing) through `apply(spec)`.
    After exec(), `result_spec` is the spec, or None if removed."""

    def __init__(self, p: Param, spec: dict | None, apply, has_audio: bool, parent=None):
        super().__init__(parent)
        self.setWindowTitle(f"Move “{p.label}”")
        self.p = p
        self.apply = apply
        self.result_spec = normalize_mod(spec or DEFAULT, p)
        lay = QVBoxLayout(self)
        intro = QLabel("Make this value move on its own. It swings away from where the slider "
                       "sits, by the depth below.")
        intro.setWordWrap(True)
        lay.addWidget(intro)
        form = QFormLayout()
        self.source = QComboBox()
        for key, (label, _) in TEMPO_SOURCES.items():
            self.source.addItem(label, key)
        self.source.insertSeparator(self.source.count())
        for key, label in AUDIO_SOURCES.items():
            self.source.addItem(label, key)
        self.shape = QComboBox()
        for key, label in SHAPES.items():
            self.shape.addItem(label, key)
        self.rate = QSpinBox()
        self.rate.setRange(1, 8)
        self.rate.setToolTip("How many times per beat / bar / loop")
        self.depth = QSlider(Qt.Horizontal)
        self.depth.setRange(-100, 100)
        self.depth_label = QLabel()
        drow = QHBoxLayout()
        drow.addWidget(self.depth, 1)
        drow.addWidget(self.depth_label)
        form.addRow("Driven by", self.source)
        form.addRow("Shape", self.shape)
        form.addRow("Times per step", self.rate)
        form.addRow("Depth", drow)
        lay.addLayout(form)
        self.note = QLabel()
        self.note.setWordWrap(True)
        self.note.setObjectName("note")
        lay.addWidget(self.note)
        self.has_audio = has_audio
        btns = QHBoxLayout()
        remove = QPushButton("Stop moving")
        remove.clicked.connect(self._remove)
        done = QPushButton("Done")
        done.setDefault(True)
        done.clicked.connect(self.accept)
        btns.addWidget(remove)
        btns.addStretch(1)
        btns.addWidget(done)
        lay.addLayout(btns)

        s = self.result_spec
        self.source.setCurrentIndex(self.source.findData(s["source"]))
        self.shape.setCurrentIndex(self.shape.findData(s["shape"]))
        self.rate.setValue(s["rate"])
        self.depth.setValue(round(s["depth"] * 100))
        for w in (self.source, self.shape):
            w.currentIndexChanged.connect(self._changed)
        self.rate.valueChanged.connect(self._changed)
        self.depth.valueChanged.connect(self._changed)
        self._changed()

    def _changed(self, *_):
        audio = self.source.currentData() in AUDIO_SOURCES
        self.shape.setEnabled(not audio)
        self.rate.setEnabled(not audio)
        self.depth_label.setText(f"{self.depth.value():+d}%")
        if audio:
            self.note.setText(("Follows the track loaded under the preview. " if self.has_audio else
                               "Load a track under the preview to see this move. ")
                              + "Audio-driven motion doesn't repeat exactly, so use it for "
                                "Instagram exports with audio; for VJ loops pick a beat/bar source "
                                "(always seamless).")
        else:
            self.note.setText("Tempo-driven: always lands back where it started, so loops stay seamless.")
        self.result_spec = normalize_mod({"source": self.source.currentData(),
                                          "shape": self.shape.currentData(),
                                          "rate": self.rate.value(),
                                          "depth": self.depth.value() / 100}, self.p)
        self.apply(self.result_spec)

    def _remove(self):
        self.result_spec = None
        self.apply(None)
        self.accept()

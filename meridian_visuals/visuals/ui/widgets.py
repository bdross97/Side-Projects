"""Control widgets generated from Param specs."""
from __future__ import annotations

import math
from pathlib import Path
from typing import Callable

from PySide6.QtCore import QObject, Qt, Signal
from PySide6.QtGui import QColor
from PySide6.QtWidgets import (QCheckBox, QColorDialog, QComboBox, QDoubleSpinBox, QFileDialog,
                               QFormLayout, QGroupBox, QHBoxLayout, QLabel, QLineEdit,
                               QPushButton, QSlider, QSpinBox, QToolButton, QVBoxLayout, QWidget)

from ..params import Param, Section

SLIDER_STEPS = 1000


class FloatControl(QWidget):
    changed = Signal(object)

    def __init__(self, p: Param, value, mod_button: QWidget | None = None):
        super().__init__()
        self.p = p
        lay = QHBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        self.slider = QSlider(Qt.Horizontal)
        self.slider.setRange(0, SLIDER_STEPS if p.kind == "float" else int(p.max - p.min))
        self.spin = QDoubleSpinBox() if p.kind == "float" else QSpinBox()
        self.spin.setRange(p.min, p.max) if p.kind == "float" else self.spin.setRange(int(p.min), int(p.max))
        if p.kind == "float":
            self.spin.setDecimals(max(0, min(3, -math.floor(math.log10(p.step)))) if p.step < 1 else 0)
            self.spin.setSingleStep(p.step)
        self.spin.setFixedWidth(72)
        self.spin.setKeyboardTracking(False)
        lay.addWidget(self.slider, 1)
        lay.addWidget(self.spin)
        if mod_button is not None:
            lay.addWidget(mod_button)
        self.set_value(value)
        self.slider.valueChanged.connect(self._from_slider)
        self.spin.valueChanged.connect(self._from_spin)

    def _to_slider(self, v) -> int:
        if self.p.kind == "int":
            return int(v - self.p.min)
        return round((v - self.p.min) / (self.p.max - self.p.min) * SLIDER_STEPS)

    def set_value(self, v):
        for w in (self.slider, self.spin):
            w.blockSignals(True)
        self.slider.setValue(self._to_slider(v))
        self.spin.setValue(v)
        for w in (self.slider, self.spin):
            w.blockSignals(False)

    def _from_slider(self, i):
        v = int(self.p.min) + i if self.p.kind == "int" else \
            self.p.min + (self.p.max - self.p.min) * i / SLIDER_STEPS
        self.spin.blockSignals(True)
        self.spin.setValue(v)
        self.spin.blockSignals(False)
        self.changed.emit(self.p.clamp(v))

    def _from_spin(self, v):
        self.slider.blockSignals(True)
        self.slider.setValue(self._to_slider(v))
        self.slider.blockSignals(False)
        self.changed.emit(self.p.clamp(v))


class ColorControl(QPushButton):
    changed = Signal(object)

    def __init__(self, p: Param, value):
        super().__init__()
        self.p = p
        self.setFixedHeight(24)
        self.set_value(value)
        self.clicked.connect(self._pick)

    def set_value(self, v):
        self.value = v
        light = QColor(v).lightnessF() > 0.6
        self.setText(v)
        self.setStyleSheet(f"background:{v}; color:{'#000' if light else '#fff'}; border-radius:4px;")

    def _pick(self):
        c = QColorDialog.getColor(QColor(self.value), self, self.p.label)
        if c.isValid():
            self.set_value(c.name())
            self.changed.emit(c.name())


class FileControl(QWidget):
    changed = Signal(object)

    def __init__(self, p: Param, value, start_dir: Callable[[], str]):
        super().__init__()
        self.p = p
        self.start_dir = start_dir
        lay = QHBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        self.edit = QLineEdit()
        self.edit.setReadOnly(True)
        self.edit.setPlaceholderText("No file chosen")
        btn = QPushButton("Choose…")
        btn.clicked.connect(self._pick)
        lay.addWidget(self.edit, 1)
        lay.addWidget(btn)
        self.set_value(value)

    def set_value(self, v):
        self.edit.setText(Path(v).name if v else "")
        self.edit.setToolTip(v)

    def _pick(self):
        path, _ = QFileDialog.getOpenFileName(self, self.p.label, self.start_dir(), self.p.file_filter)
        if path:
            self.set_value(path)
            self.changed.emit(path)


def make_control(p: Param, value, start_dir: Callable[[], str],
                 mod_button: QWidget | None = None) -> QWidget:
    if p.kind in ("float", "int"):
        return FloatControl(p, value, mod_button)
    if p.kind == "color":
        return ColorControl(p, value)
    if p.kind == "file":
        return FileControl(p, value, start_dir)
    if p.kind == "bool":
        w = QCheckBox()
        w.setChecked(bool(value))
        w.changed = w.toggled
        return w
    if p.kind == "choice":
        w = QComboBox()
        for val, label in p.options:
            w.addItem(label, val)
        w.setCurrentIndex(max(0, w.findData(value)))
        w.changed = _ComboRelay(w).changed
        return w
    w = QLineEdit(str(value))
    w.changed = _LineRelay(w).changed
    return w


class _ComboRelay(QObject):
    changed = Signal(object)

    def __init__(self, combo: QComboBox):
        super().__init__(combo)
        combo.currentIndexChanged.connect(lambda _i: self.changed.emit(combo.currentData()))


class _LineRelay(QObject):
    changed = Signal(object)

    def __init__(self, edit: QLineEdit):
        super().__init__(edit)
        edit.editingFinished.connect(lambda: self.changed.emit(edit.text()))


class Swatches(QWidget):
    """A row of color chips (read-only)."""

    def __init__(self, colors: list[str]):
        super().__init__()
        lay = QHBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(3)
        for c in colors:
            chip = QLabel()
            chip.setFixedHeight(22)
            chip.setToolTip(c)
            chip.setStyleSheet(f"background:{c}; border-radius:3px;")
            lay.addWidget(chip, 1)


class SectionBox(QGroupBox):
    """One titled panel section: collapse arrow, optional Enabled toggle,
    extra buttons (e.g. move/remove), Randomize, Reset, then one row per
    param. `get` returns the live dict it edits; `on_change(key, value)` is
    called for every edit, `on_replace(values)` for Randomize/Reset."""

    def __init__(self, section: Section, get: Callable[[], dict],
                 on_change: Callable[[str, object], None],
                 on_replace: Callable[[dict], None],
                 title: str | None = None, hidden: set[str] = frozenset(),
                 start_dir: Callable[[], str] = lambda: str(Path.home()),
                 note: str = "", extra_buttons: list = (), collapsed: bool = False,
                 on_collapse: Callable[[bool], None] | None = None,
                 footer: QWidget | None = None,
                 edit_mod: Callable[[Param, dict | None], dict | None] | None = None):
        super().__init__(title or section.title)
        self.section = section
        values = get()
        outer = QVBoxLayout(self)
        outer.setContentsMargins(8, 6, 8, 8)
        head = QHBoxLayout()
        arrow = QToolButton()
        arrow.setAutoRaise(True)
        arrow.setFocusPolicy(Qt.NoFocus)
        head.addWidget(arrow)
        if section.toggle:
            en = QCheckBox("On")
            en.setToolTip("Turn this effect on or off")
            en.setFocusPolicy(Qt.NoFocus)
            en.setChecked(values.get("enabled", False))
            en.toggled.connect(lambda v: on_change("enabled", v))
            head.addWidget(en)
        head.addStretch(1)
        for text, tip, fn in extra_buttons:
            b = QToolButton()
            b.setText(text)
            b.setToolTip(tip)
            b.setFocusPolicy(Qt.NoFocus)
            b.clicked.connect(lambda _checked=False, fn=fn: fn())
            head.addWidget(b)
        if any(p.randomize for p in section.params if p.key not in hidden):
            rnd = QToolButton()
            rnd.setText("Randomize")
            rnd.setFocusPolicy(Qt.NoFocus)
            rnd.setToolTip("New random values for this section (Cmd+Z to undo)")
            rnd.clicked.connect(lambda: on_replace(section.randomized(
                get(), keys={p.key for p in section.params if p.key not in hidden})))
            head.addWidget(rnd)
        reset = QToolButton()
        reset.setText("Reset")
        reset.setFocusPolicy(Qt.NoFocus)
        reset.setToolTip("Back to defaults for this section")

        def do_reset():
            fresh = section.defaults()
            if section.toggle:
                fresh["enabled"] = get().get("enabled", False)
            for p in section.params:
                if not p.randomize and p.kind in ("file", "text"):
                    fresh[p.key] = get()[p.key]   # keep chosen files / typed text
            on_replace(fresh)
        reset.clicked.connect(do_reset)
        head.addWidget(reset)
        outer.addLayout(head)

        body = QWidget()
        bl = QVBoxLayout(body)
        bl.setContentsMargins(0, 0, 0, 0)
        if note:
            lbl = QLabel(note)
            lbl.setWordWrap(True)
            lbl.setObjectName("note")
            bl.addWidget(lbl)
        form = QFormLayout()
        form.setLabelAlignment(Qt.AlignRight)
        form.setRowWrapPolicy(QFormLayout.DontWrapRows)
        self.controls = {}
        for p in section.params:
            if p.key in hidden:
                continue
            mod_btn = None
            if edit_mod is not None and p.modulatable:
                mod_btn = self._mod_button(p, get, on_change, edit_mod)
            w = make_control(p, values[p.key], start_dir, mod_btn)
            w.changed.connect(lambda v, k=p.key: on_change(k, v))
            label = QLabel(p.label)
            if p.help:
                label.setToolTip(p.help)
                w.setToolTip(p.help)
            form.addRow(label, w)
            self.controls[p.key] = w
        bl.addLayout(form)
        if footer is not None:
            bl.addWidget(footer)
        outer.addWidget(body)

        def set_collapsed(c: bool):
            body.setVisible(not c)
            arrow.setArrowType(Qt.RightArrow if c else Qt.DownArrow)
            arrow.setToolTip("Expand" if c else "Collapse")

        def toggle():
            c = body.isVisible()
            set_collapsed(c)
            if on_collapse:
                on_collapse(c)
        arrow.clicked.connect(toggle)
        set_collapsed(collapsed)

    @staticmethod
    def _mod_button(p: Param, get, on_change, edit_mod) -> QToolButton:
        """The little wave button: makes this value move with the beat/audio."""
        from ..mods import describe
        b = QToolButton()
        b.setText("∿")
        b.setCheckable(True)
        b.setFocusPolicy(Qt.NoFocus)
        b.setFixedWidth(26)

        def refresh():
            spec = (get().get("mods") or {}).get(p.key)
            b.setChecked(spec is not None)
            b.setToolTip(f"Moving: {describe(spec)}. Click to change." if spec else
                         "Make this move by itself: with the beat, bar, loop, or the music")

        def click():
            mods = dict(get().get("mods") or {})
            spec = edit_mod(p, mods.get(p.key))
            mods = dict(get().get("mods") or {})   # dialog edits live; read back the result
            if spec is None:
                mods.pop(p.key, None)
            else:
                mods[p.key] = spec
            on_change("mods", mods)
            refresh()
        b.clicked.connect(lambda _c=False: click())
        refresh()
        return b


class Meters(QWidget):
    """Live audio levels: kick/bass, mids, highs, loudness, hits."""

    LABELS = (("bass", "Kick"), ("mid", "Mid"), ("high", "High"), ("level", "Loud"), ("hits", "Hits"))

    def __init__(self):
        super().__init__()
        self.values = {}
        self.setFixedSize(170, 26)
        self.setToolTip("What the visuals can react to right now (choose these as ∿ sources)")

    def set_values(self, values: dict | None):
        self.values = values or {}
        self.update()

    def paintEvent(self, _e):
        from PySide6.QtGui import QPainter
        p = QPainter(self)
        w = self.width() / len(self.LABELS)
        for i, (key, label) in enumerate(self.LABELS):
            v = max(0.0, min(1.0, self.values.get(key, 0.0)))
            x = int(i * w) + 2
            bw = int(w) - 4
            p.fillRect(x, 0, bw, 16, QColor("#2b2b2b"))
            p.fillRect(x, int(16 * (1 - v)), bw, int(16 * v) + 1, QColor("#7fb08f"))
            p.setPen(QColor("#9a9a9a"))
            f = p.font()
            f.setPixelSize(9)
            p.setFont(f)
            p.drawText(x, 17, bw, 9, Qt.AlignCenter, label)
        p.end()

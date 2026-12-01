"""Palettes: pull the main colors out of a photo, and resolve a layer's
palette setting (manual / pack / image) to actual colors.

Extraction groups similar pixels together (k-means clustering) in OKLab, a
color space where distances match how different colors *look*, then keeps
the 5 biggest, most distinct groups and sorts them dark -> light.
"""
from __future__ import annotations

import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image

from . import CACHE_DIR
from .packs import ALL_PALETTES

N_COLORS = 5


def open_image(path: str) -> Image.Image:
    """Pillow image for any photo, including iPhone HEIC (converted with
    macOS's built-in `sips`, cached)."""
    p = Path(path)
    if p.suffix.lower() in (".heic", ".heif"):
        out = CACHE_DIR / "photos" / f"{p.stem}_{int(p.stat().st_mtime)}.png"
        if not out.exists():
            out.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["sips", "-s", "format", "png", str(p), "--out", str(out)],
                           check=True, capture_output=True, timeout=120)
        p = out
    im = Image.open(p)
    try:
        from PIL import ImageOps
        im = ImageOps.exif_transpose(im)   # phone photos store rotation separately
    except Exception:
        pass
    return im


def _srgb_to_oklab(rgb: np.ndarray) -> np.ndarray:
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    m1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929],
                   [0.2119034982, 0.6806995451, 0.1073969566],
                   [0.0883024619, 0.2817188376, 0.6299787005]])
    lms = np.cbrt(lin @ m1.T)
    m2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468],
                   [1.9779984951, -2.4285922050, 0.4505937099],
                   [0.0259040371, 0.7827717662, -0.8086757660]])
    return lms @ m2.T


def _oklab_to_srgb(lab: np.ndarray) -> np.ndarray:
    m2i = np.array([[1.0, 0.3963377774, 0.2158037573],
                    [1.0, -0.1055613458, -0.0638541728],
                    [1.0, -0.0894841775, -1.2914855480]])
    lms = (lab @ m2i.T) ** 3
    m1i = np.array([[4.0767416621, -3.3077115913, 0.2309699292],
                    [-1.2684380046, 2.6097574011, -0.3413193965],
                    [-0.0041960863, -0.7034186147, 1.7076147010]])
    lin = np.clip(lms @ m1i.T, 0, 1)
    return np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)


@lru_cache(maxsize=64)
def _extract(path: str, mtime: float) -> tuple[str, ...]:
    im = open_image(path)
    im.draft("RGB", (320, 320))   # JPEGs decode straight at low resolution (fast)
    im = im.convert("RGB")
    im.thumbnail((160, 160))
    lab = _srgb_to_oklab(np.asarray(im, np.float64).reshape(-1, 3) / 255.0)
    rng = np.random.default_rng(0)       # fixed seed: same photo -> same palette
    k = 8
    # k-means++ start: spread the initial centers out
    centers = [lab[rng.integers(len(lab))]]
    for _ in range(k - 1):
        d = np.min([((lab - c) ** 2).sum(1) for c in centers], axis=0)
        if d.sum() <= 1e-12:
            break                  # fewer distinct colors than k (flat graphics)
        centers.append(lab[rng.choice(len(lab), p=d / d.sum())])
    centers = np.array(centers)
    k = len(centers)
    for _ in range(25):
        labels = ((lab[:, None, :] - centers[None]) ** 2).sum(2).argmin(1)
        for i in range(k):
            if np.any(labels == i):
                centers[i] = lab[labels == i].mean(0)
    weight = np.bincount(labels, minlength=k) / len(lab)
    chroma = np.hypot(centers[:, 1], centers[:, 2])
    score = weight * (0.35 + chroma * 4)   # favor big areas, and colorful ones
    # Always keep the darkest and lightest real colors (at least 3% of the
    # picture), so generators get a proper shadow and highlight.
    significant = np.flatnonzero(weight >= 0.03)
    chosen = [int(significant[centers[significant, 0].argmin()]),
              int(significant[centers[significant, 0].argmax()])]
    chosen = list(dict.fromkeys(chosen))
    while len(chosen) < min(N_COLORS, k):
        dist = np.min([np.sqrt(((centers - centers[c]) ** 2).sum(1)) for c in chosen], axis=0)
        cand = score * np.clip(dist / 0.12, 0, 1)   # skip near-duplicates
        cand[chosen] = -1
        if cand.max() <= 0:
            break
        chosen.append(int(cand.argmax()))
    picked = centers[chosen]
    picked = picked[np.argsort(picked[:, 0])]   # dark -> light
    if len(picked) < N_COLORS:
        # Too few colors in the picture: blend between the ones found.
        x = np.linspace(0, len(picked) - 1, N_COLORS)
        picked = np.array([np.interp(x, np.arange(len(picked)), picked[:, ch])
                           for ch in range(3)]).T
    rgb = _oklab_to_srgb(picked)
    return tuple("#%02x%02x%02x" % tuple(int(round(c * 255)) for c in col) for col in rgb)


def extract(path: str) -> list[str]:
    return list(_extract(path, Path(path).stat().st_mtime))


def resolve(spec: dict) -> list[str] | None:
    """Colors for a palette setting, or None for 'manual'. The variation
    reorders colors for a different look from the same palette."""
    src = spec.get("palette_source", "manual")
    cols = None
    if src == "pack":
        cols = ALL_PALETTES.get(spec.get("palette_name"))
    elif src == "image":
        img = spec.get("palette_image")
        if img and Path(img).exists():
            try:
                cols = extract(img)
            except Exception:
                cols = None
    if not cols:
        return None
    cols = list(cols)
    v = int(spec.get("palette_variation", 0))
    if v == 1:
        cols.reverse()                        # light <-> dark swapped
    elif v >= 2:
        rng = np.random.default_rng(v)
        cols = [cols[i] for i in rng.permutation(len(cols))]
    return cols


def assign(colors: list[str], count: int) -> list[str]:
    """Pick `count` colors spread across the palette (1 -> the lightest)."""
    if count <= 0:
        return []
    if count == 1:
        return [colors[-1]]
    idx = np.round(np.linspace(0, len(colors) - 1, count)).astype(int)
    return [colors[i] for i in idx]

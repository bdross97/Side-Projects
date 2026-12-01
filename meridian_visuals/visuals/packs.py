"""Style packs: named palettes and the defaults new layers start with."""
from __future__ import annotations

from pathlib import Path

# Every palette is 5 colors, dark -> light. Generators take colors from it in
# that order (shadow, mid, highlight...), single-color generators take the
# lightest.
PALETTES = {
    "meridian": {
        "moss": ["#0b1f14", "#1f4d2e", "#4f7d4a", "#a3b86c", "#e8e3c0"],
        "bloom": ["#1a0f1e", "#5b2346", "#b5476b", "#f29fb0", "#ffe4d1"],
        "tide": ["#031a2a", "#0c4a6e", "#1f6f8b", "#7fc8d8", "#e9fbff"],
        "golden hour": ["#1c0f0a", "#6b2d1a", "#d0632a", "#f5b461", "#fff1cf"],
        "erosion": ["#241612", "#6e3b26", "#b4673f", "#d9a77a", "#f3e2c7"],
        "winter": ["#0d1117", "#2b3a4a", "#6b8299", "#b9c9d6", "#f5f8fa"],
        "migration dusk": ["#120d26", "#3b2a5c", "#8a4f7d", "#e08e6d", "#f9d8a7"],
        "fern": ["#07150c", "#163b22", "#2f6b3a", "#7fae5a", "#d7e8b0"],
        "redwood": ["#170c08", "#4a2116", "#8c3f26", "#c98b5a", "#efd9b8"],
        "lavender field": ["#16122a", "#3e3466", "#7b6aa8", "#b9a6d6", "#f1e6f2"],
        "wildflower": ["#121a10", "#3f5a2a", "#d9a441", "#e46f7a", "#fbeed8"],
        "autumn maple": ["#1d0b05", "#5e1a0e", "#b8401c", "#e9922f", "#f8d78e"],
        "sakura": ["#1e1418", "#5b3a48", "#c97f98", "#f2bccb", "#fff3f5"],
        "glacier": ["#06121c", "#1c3f58", "#4f87a6", "#a5d4e4", "#f2fbff"],
        "coral reef": ["#041c24", "#0e5a62", "#2aa198", "#f08a6c", "#ffe2c8"],
        "desert bloom": ["#1f130c", "#6e4630", "#c58b5c", "#e7b9a0", "#f6e9d6"],
        "storm front": ["#0b0e12", "#262f3a", "#4d5b69", "#8e9aa3", "#dfe4e6"],
        "monsoon green": ["#08130f", "#1d3b30", "#3e6b55", "#8fb39a", "#e3efe4"],
        "first light": ["#14101c", "#3c2f4a", "#a3707e", "#efb79a", "#fff2d8"],
        "sun and land": ["#0e0a1f", "#3a1c3a", "#c8482e", "#f6a64a", "#fff0cf"],
        "sea and sky": ["#04101f", "#0b3a5a", "#1f7f9c", "#86cfe0", "#f3fbff"],
        "solstice": ["#100b24", "#4a1f5a", "#d6456b", "#ffb26b", "#fff4dc"],
        "blue hour": ["#070c1e", "#1c2a5a", "#5a4f9a", "#e08ab0", "#fde9d9"],
        "low tide": ["#0a1412", "#1e4a48", "#7f8f6a", "#e0b98a", "#fbf1df"],
    },
    "techoma": {
        "white on black": ["#000000", "#1a1a1a", "#555555", "#b3b3b3", "#ffffff"],
        "steel": ["#050607", "#20252a", "#4a525a", "#9aa3ab", "#e9edf0"],
        "ice": ["#000000", "#0a1418", "#2c4a55", "#9fd4e0", "#ffffff"],
        "red laser": ["#000000", "#1a0000", "#5e0000", "#ff1a1a", "#ffffff"],
        "graphite": ["#050505", "#161616", "#2e2e2e", "#6b6b6b", "#d6d6d6"],
        "concrete": ["#0d0d0c", "#2b2b29", "#5e5e5a", "#9c9c97", "#e4e4df"],
        "carbon": ["#000000", "#0b0c0d", "#1c1e20", "#3a3d40", "#c9cbcc"],
        "smoke": ["#070707", "#232323", "#4b4b4b", "#8a8a8a", "#f2f2f2"],
        "asphalt": ["#030303", "#141414", "#262626", "#404040", "#a8a8a8"],
        "chrome": ["#000000", "#2a2c2e", "#7d8184", "#c4c8cb", "#ffffff"],
        "night trail": ["#000000", "#0a0a0a", "#303030", "#9e9e9e", "#fffef5"],
        # Toyota Tacoma paint colors (code 4V6 Quicksand/Sandstone, Cement, Magnetic Gray).
        # Toyota publishes no hex values; these are approximations of the paint.
        "sandstone tacoma": ["#14120f", "#3d362d", "#7d705e", "#b9a588", "#ece4d6"],
        "cement tacoma": ["#0e0e0d", "#3a3b39", "#6e706c", "#8e908b", "#e0e0dc"],
        "magnetic gray tacoma": ["#050606", "#24272a", "#4a4e52", "#5f6366", "#d8dadb"],
    },
}

ALL_PALETTES = {name: cols for pack in PALETTES.values() for name, cols in pack.items()}

PACK_DEFAULTS = {
    "meridian": {
        "palette": "moss",
        "generator": "flow",
        "font": "Avenir Next",
        "overlay": {"mode": "image",
                    "source": str(Path.home() / "Desktop/Meridian Assets/asset pack/"
                                  "meridian_white_transparent.svg"),
                    "size": 0.55, "anchor": "line", "animation": "breathe", "anim_amount": 0.3},
    },
    "techoma": {
        "palette": "white on black",
        "generator": "tunnel",
        "font": "Paladins",
        "overlay": {"mode": "text", "text": "THE TECHOMA", "font": "Paladins",
                    "color": "#ffffff", "size": 0.85, "animation": "pulse", "anim_amount": 0.35},
    },
}


def palette_options() -> tuple:
    return tuple((name, f"{name}  [{pack}]") for pack, pals in PALETTES.items() for name in pals)

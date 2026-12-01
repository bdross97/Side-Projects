// Theme values JS needs (charts, haptics). Mirrors the CSS tokens in globals.css.

export const COLORS = {
  void: "#0A0A0A",
  slab: "#141414",
  slab2: "#1C1C1C",
  edge: "#2A2A2A",
  bone: "#EDEAE3",
  ash: "#9A968E",
  blood: "#C1121F",
  acid: "#B6FF3B",
};

/** Recharts styling for Progress (Phase 3). */
export const CHART = {
  background: COLORS.void,
  axisText: COLORS.bone,
  grid: COLORS.edge,
  dailyDot: { fill: "#6B6862", r: 3 },
  avgLine: { stroke: COLORS.blood, strokeWidth: 2.5 },
  targetBand: { fill: COLORS.blood, fillOpacity: 0.16, stroke: "none" },
  milestoneMarker: { stroke: COLORS.acid, strokeWidth: 2.5, size: 7 },
  tooltip: {
    contentStyle: {
      background: COLORS.slab2,
      border: `2px solid ${COLORS.edge}`,
      borderRadius: 0,
      fontFamily: "var(--font-mono)",
      color: COLORS.bone,
    },
  },
};

/** navigator.vibrate patterns (ms). */
export const VIBRATE = {
  restDone: [400, 120, 400, 120, 700],
  setLogged: [30],
  pr: [80, 60, 80, 60, 250],
};

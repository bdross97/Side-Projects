// App identity. The monogram is original: an angular blackletter-style "IP"
// (Iron Penance) cut by a red slash that runs behind the letters. Shared by the header and the icon script.

export const APP_NAME = "Iron Penance";
export const APP_SHORT = "Penance";

export const BRAND = {
  void: "#0A0A0A",
  bone: "#EDEAE3",
  blood: "#C1121F",
};

/** viewBox 0 0 100 100 */
export const MONOGRAM = {
  // "I": diamond-cut stem with a thorn pointing out.
  i: "M22 26 L30 18 L38 26 L38 74 L30 82 L22 74 L22 52 L16 49 L22 46 Z",
  // "P": stem with a long descender, angular bowl with a cut counter.
  p: "M46 27 L52 20 L58 27 L58 22 L74 22 L83 31 L83 49 L74 58 L58 58 L58 84 L52 91 L46 84 L46 63 L41 60 L46 57 Z M58 30 L58 50 L70 50 L75 45 L75 35 L70 30 Z",
  slash: "M6 78 L11 84 L94 22 L89 16 Z",
};

export function monogramSvg(size: number, opts: { padding?: number; background?: boolean } = {}) {
  const pad = opts.padding ?? 0;
  const scale = (100 - pad * 2) / 100;
  const bg = opts.background === false ? "" : `<rect width="100" height="100" fill="${BRAND.void}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${bg}<g transform="translate(${pad} ${pad}) scale(${scale})"><path fill="${BRAND.blood}" d="${MONOGRAM.slash}"/><g fill="${BRAND.bone}" fill-rule="evenodd" stroke="${BRAND.void}" stroke-width="3" paint-order="stroke"><path d="${MONOGRAM.i}"/><path d="${MONOGRAM.p}"/></g></g></svg>`;
}

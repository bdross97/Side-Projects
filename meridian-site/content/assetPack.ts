// The asset pack for promoters: logos and press photos, at /asset-pack/.
// Files live in public/asset-pack/ (metadata stripped), with small previews
// in public/asset-pack/previews/. The zip holds every file below; rebuild it
// when one changes. File sizes are read at build time, not written here.

export type PackFile = {
  file: string; // in public/asset-pack/
  label: string;
  note: string;
  preview: string; // in public/asset-pack/previews/, or the svg itself
  // "dark" puts a white logo on a plum tile so it's visible
  tile?: "dark";
};

export const assetPack = {
  zip: "meridian-asset-pack.zip",
  files: [
    { file: "meridian-promo-03.png", label: "press photo 1", note: "transparent background, 2585 x 3754", preview: "previews/meridian-promo-03.png" },
    { file: "meridian-promo-01.png", label: "press photo 2", note: "transparent background, 2091 x 2921", preview: "previews/meridian-promo-01.png" },
    { file: "meridian-promo-02.png", label: "press photo 3", note: "transparent background, 3034 x 3256", preview: "previews/meridian-promo-02.png" },
    { file: "meridian-logo-black.png", label: "logo, black", note: "transparent png, 3000 x 1200", preview: "previews/meridian-logo-black.png" },
    { file: "meridian-logo-white.png", label: "logo, white", note: "transparent png, 3000 x 1200", preview: "previews/meridian-logo-white.png", tile: "dark" },
    { file: "meridian-logo-black.svg", label: "logo, black", note: "svg, any size", preview: "meridian-logo-black.svg" },
    { file: "meridian-logo-white.svg", label: "logo, white", note: "svg, any size", preview: "meridian-logo-white.svg", tile: "dark" },
  ] satisfies PackFile[],
};

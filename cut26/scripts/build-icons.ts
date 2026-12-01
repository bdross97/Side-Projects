// Renders the monogram to the PNG/SVG icons the manifest and iOS need.
//   npx tsx scripts/build-icons.ts

import { mkdirSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { monogramSvg } from "../src/lib/brand";

const png = (svg: string) => new Resvg(svg).render().asPng();

mkdirSync("public/icons", { recursive: true });
writeFileSync("src/app/icon.svg", monogramSvg(512));
writeFileSync("public/icons/icon-192.png", png(monogramSvg(192)));
writeFileSync("public/icons/icon-512.png", png(monogramSvg(512)));
// Maskable: keep the mark inside the 80% safe zone.
writeFileSync("public/icons/maskable-512.png", png(monogramSvg(512, { padding: 14 })));
writeFileSync("src/app/apple-icon.png", png(monogramSvg(180, { padding: 6 })));
console.log("Icons written.");

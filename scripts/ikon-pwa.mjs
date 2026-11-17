// scripts/ikon-pwa.mjs — renders the PWA icons of apps/laman from its SVG sources.
//   node scripts/ikon-pwa.mjs
// Output (apps/laman/public/ikon/): ikon-192.png, ikon-512.png, ikon-maskable-512.png, apple-touch-icon.png (180).
// sharp is not a direct dependency: it is resolved through next's own dependency.

import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const laman = path.join(akar, "apps", "laman");
const folder = path.join(laman, "public", "ikon");

const requireDariSkrip = createRequire(import.meta.url);
const requireDariNext = createRequire(requireDariSkrip.resolve("next/package.json", { paths: [laman] }));
const sharp = requireDariNext("sharp");

// "any" icons use the rounded mark; the maskable and the Apple icon are full-bleed
// (the platform applies its own mask / corners, and iOS paints transparency black).
const hasil = [
  { sumber: "rangka.svg", fail: "ikon-192.png", saiz: 192 },
  { sumber: "rangka.svg", fail: "ikon-512.png", saiz: 512 },
  { sumber: "rangka-maskable.svg", fail: "ikon-maskable-512.png", saiz: 512 },
  { sumber: "rangka-maskable.svg", fail: "apple-touch-icon.png", saiz: 180 },
];

for (const { sumber, fail, saiz } of hasil) {
  const svg = await readFile(path.join(folder, sumber));
  await sharp(svg, { density: 288 }).resize(saiz, saiz).png().toFile(path.join(folder, fail));
  console.log(`ikon-pwa: ${fail} (${saiz}x${saiz}) dari ${sumber}`);
}

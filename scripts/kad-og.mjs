// scripts/kad-og.mjs — renders the link-preview card (Open Graph image) of laman, tempah and hadir.
//   node scripts/kad-og.mjs
// Output: apps/<app>/public/og/<locale>.png at meta.kadOg.lebar x tinggi from that app's konfig.json.
// Colours come from packages/ui/tokens.css, text from the app's message files, the icon from the app's own SVG.
// The card sentence is `laman.kadOg` (laman) or `aplikasi.kadOg` (tempah, hadir): short enough for 3 lines with no
// ellipsis (kad-og.test.mjs checks it). The meta descriptions (`laman.keteranganMeta`, `aplikasi.keterangan`) are not used.
// sharp is not a direct dependency: it is resolved through next's own dependency (as in ikon-pwa.mjs).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const aplikasiKad = ["laman", "tempah", "hadir"];
export const lokalKad = ["ms", "en"];
const tokenPerlu = ["papan", "kapur", "pensel", "garis"];

const fonTajuk = '"Bricolage Grotesque", "DejaVu Sans", sans-serif';
const fonBadan = '"Atkinson Hyperlegible", "DejaVu Sans", sans-serif';
const lebarHurufNisbah = 0.52; // average glyph width / font size, used only to wrap lines
const barisMaks = 3;

/** Read the four colours the card needs from tokens.css. Throws when one is missing. */
export function bacaToken(cssText) {
  const hasil = {};
  for (const nama of tokenPerlu) {
    const padan = new RegExp(`--${nama}\\s*:\\s*(#[0-9a-fA-F]{3,8})\\b`).exec(cssText);
    if (padan === null) throw new Error(`kad-og: token --${nama} not found in tokens.css`);
    hasil[nama] = padan[1];
  }
  return hasil;
}

export function lepasXml(teks) {
  return String(teks)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Greedy word wrap to at most `barisMaksimum` lines of `aksara` characters; the last line ends with an ellipsis when cut. */
export function bungkus(teks, aksara, barisMaksimum = barisMaks) {
  const baris = [];
  let semasa = "";
  const perkataan = teks.split(/\s+/).filter(Boolean);
  let i = 0;
  for (; i < perkataan.length; i++) {
    const calon = semasa === "" ? perkataan[i] : `${semasa} ${perkataan[i]}`;
    if (calon.length <= aksara || semasa === "") {
      semasa = calon;
    } else {
      baris.push(semasa);
      semasa = perkataan[i];
      if (baris.length === barisMaksimum) break;
    }
  }
  if (baris.length < barisMaksimum && semasa !== "") {
    baris.push(semasa);
    i = perkataan.length;
  }
  if (i < perkataan.length) {
    const akhir = baris[barisMaksimum - 1] ?? "";
    baris[barisMaksimum - 1] =
      akhir.length < aksara ? `${akhir}…` : `${akhir.slice(0, Math.max(0, aksara - 1)).trimEnd()}…`;
  }
  return baris;
}

/** Margin, icon and text column of the card, and how many characters of the body text fit on one line. */
export function geometriKad(lebar, tinggi) {
  const jidar = tinggi * 0.1;
  const saizIkon = tinggi * 0.5;
  const xTeks = jidar + saizIkon + jidar;
  const lebarTeks = lebar - xTeks - jidar;
  const saizBadan = tinggi * 0.066;
  const aksara = Math.max(1, Math.floor(lebarTeks / (saizBadan * lebarHurufNisbah)));
  return { jidar, saizIkon, xTeks, lebarTeks, saizBadan, aksara };
}

/** Wrap the card sentence exactly as `kadSvg` does: at most `barisMaks` lines. */
export function bungkusKad(keterangan, lebar, tinggi) {
  return bungkus(keterangan, geometriKad(lebar, tinggi).aksara, barisMaks);
}

/** The card as an SVG string. All geometry is a fraction of `lebar` and `tinggi`. */
export function kadSvg({ lebar, tinggi, token, ikonSvg, nama, keterangan, hos }) {
  const { jidar, saizIkon, xTeks, lebarTeks, saizBadan } = geometriKad(lebar, tinggi);
  const saizNama = tinggi * 0.15;
  const saizHos = tinggi * 0.04;
  const baris = bungkusKad(keterangan, lebar, tinggi);
  const jarakBaris = saizBadan * 1.45;
  const yNama = tinggi * 0.36;
  const yGaris = yNama + saizNama * 0.4;
  const yBadan = yGaris + saizBadan * 2;
  const ikonUri = `data:image/svg+xml;base64,${Buffer.from(ikonSvg).toString("base64")}`;
  const teksBaris = baris
    .map((b, n) => `<tspan x="${xTeks}" y="${(yBadan + n * jarakBaris).toFixed(1)}">${lepasXml(b)}</tspan>`)
    .join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${lebar}" height="${tinggi}" viewBox="0 0 ${lebar} ${tinggi}">`,
    `<rect width="${lebar}" height="${tinggi}" fill="${token.papan}"/>`,
    `<image href="${ikonUri}" x="${jidar}" y="${(tinggi - saizIkon) / 2}" width="${saizIkon}" height="${saizIkon}"/>`,
    `<text x="${xTeks}" y="${yNama}" font-family='${fonTajuk}' font-weight="700" font-size="${saizNama}" fill="${token.kapur}">${lepasXml(nama)}</text>`,
    `<rect x="${xTeks}" y="${yGaris}" width="${lebarTeks}" height="${Math.max(2, tinggi * 0.006)}" fill="${token.pensel}"/>`,
    `<text font-family='${fonBadan}' font-size="${saizBadan}" fill="${token.kapur}">${teksBaris}</text>`,
    `<text x="${jidar}" y="${tinggi - jidar * 0.7}" font-family='${fonBadan}' font-size="${saizHos}" fill="${token.garis}">${lepasXml(hos)}</text>`,
    "</svg>",
  ].join("\n");
}

/** Width and height from the IHDR chunk of a PNG. Throws when the buffer is not a PNG. */
export function periksaPng(buffer) {
  const tandatangan = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (
    buffer.length < 24 ||
    !tandatangan.every((b, i) => buffer[i] === b) ||
    buffer.toString("latin1", 12, 16) !== "IHDR"
  ) {
    throw new Error("kad-og: not a PNG (signature or IHDR missing)");
  }
  return { lebar: buffer.readUInt32BE(16), tinggi: buffer.readUInt32BE(20) };
}

async function bacaJson(laluan) {
  return JSON.parse(await readFile(laluan, "utf8"));
}

/** Read what one card needs from the repo: config, texts and icon of app `app` in locale `lokal`. */
export async function bahanKad(app, lokal) {
  const folder = path.join(akar, "apps", app);
  const konfig = await bacaJson(path.join(folder, "konfig.json"));
  const mesej = await bacaJson(path.join(folder, "mesej", `${lokal}.json`));
  const laman = app === "laman";
  const nama = laman ? konfig.pwa.nama : mesej.aplikasi.nama;
  // kadOg is a short sentence written to fit the card; the meta description (keteranganMeta, keterangan) is longer and is not used here.
  const keterangan = laman ? mesej.laman.kadOg : mesej.aplikasi.kadOg;
  const ikonSvg = await readFile(path.join(folder, "public", "ikon", laman ? "rangka.svg" : "aplikasi.svg"), "utf8");
  return { meta: konfig.meta, nama, keterangan, ikonSvg };
}

async function utama() {
  const requireDariSkrip = createRequire(import.meta.url);
  const laman = path.join(akar, "apps", "laman");
  const requireDariNext = createRequire(requireDariSkrip.resolve("next/package.json", { paths: [laman] }));
  const sharp = requireDariNext("sharp");
  const token = bacaToken(await readFile(path.join(akar, "packages", "ui", "tokens.css"), "utf8"));
  let gagal = false;
  for (const app of aplikasiKad) {
    for (const lokal of lokalKad) {
      const { meta, nama, keterangan, ikonSvg } = await bahanKad(app, lokal);
      const { lebar, tinggi, bajetKb } = meta.kadOg;
      const svg = kadSvg({ lebar, tinggi, token, ikonSvg, nama, keterangan, hos: new URL(meta.urlAsas).host });
      const fail = path.join(akar, "apps", app, "public", "og", `${lokal}.png`);
      const png = await sharp(Buffer.from(svg), { density: 72 })
        .resize(lebar, tinggi)
        .png({ compressionLevel: 9, palette: true })
        .toBuffer();
      await mkdir(path.dirname(fail), { recursive: true });
      await writeFile(fail, png);
      const ukuran = periksaPng(png);
      const rujuk = path.relative(akar, fail);
      if (ukuran.lebar !== lebar || ukuran.tinggi !== tinggi) {
        console.error(`kad-og: ${rujuk} is ${ukuran.lebar}x${ukuran.tinggi}, expected ${lebar}x${tinggi}`);
        gagal = true;
      } else if (png.length > bajetKb * 1024) {
        console.error(`kad-og: ${rujuk} is ${(png.length / 1024).toFixed(1)} KB, budget ${bajetKb} KB`);
        gagal = true;
      } else {
        console.log(`kad-og: ${rujuk} (${lebar}x${tinggi}, ${(png.length / 1024).toFixed(1)} KB)`);
      }
    }
  }
  if (gagal) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await utama();
}

// QR sign of a sumber (R14). Pure: no DB, no clock, no Node-only API, no network.
// `uqr` makes the module matrix; this file builds the URL a scan opens and the SVG string that draws the matrix.

import { encode } from "uqr";

/** Error correction levels of the encoder, lowest to highest. The one in use comes from `konfig.json`. */
export const arasEcc = ["L", "M", "Q", "H"] as const;
export type ArasEcc = (typeof arasEcc)[number];

export interface PilihanQr {
  ecc: ArasEcc;
  /** Quiet zone around the code, in modules. The QR standard asks for 4. */
  zonSenyap: number;
  /** Accessible name of the image (translated by the caller). */
  label: string;
}

/**
 * The organisation-scoped day-view URL of one sumber: `<origin>/o/<slug>?sumber=<id>`.
 * No locale prefix (the router picks the scanner's language and keeps the query), no other query key, no fragment,
 * nothing secret or personal. `urlAsas` is an http(s) origin; a trailing slash is dropped. Throws on anything else.
 */
export function urlQrSumber(urlAsas: string, slug: string, sumberId: string): string {
  const asas = new URL(urlAsas);
  if (asas.protocol !== "http:" && asas.protocol !== "https:") {
    throw new Error(`urlQrSumber: base URL must be http(s), got ${asas.protocol}`);
  }
  return `${asas.origin}/o/${encodeURIComponent(slug)}?sumber=${encodeURIComponent(sumberId)}`;
}

/** Dark modules of the code, `data[y][x]`, without any border (the quiet zone is added when drawing). */
export function matriksQr(teks: string, ecc: ArasEcc): { data: boolean[][]; size: number } {
  const { data, size } = encode(teks, { ecc, border: 0 });
  return { data, size };
}

function lepasXml(teks: string): string {
  return teks.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Path data of the dark modules: one rectangle per horizontal run, so the string stays short. */
function laluanModul(data: readonly (readonly boolean[])[]): string {
  const bahagian: string[] = [];
  data.forEach((baris, y) => {
    let x = 0;
    while (x < baris.length) {
      if (baris[x] !== true) {
        x += 1;
        continue;
      }
      const mula = x;
      while (x < baris.length && baris[x] === true) x += 1;
      bahagian.push(`M${mula} ${y}h${x - mula}v1h${mula - x}z`);
    }
  });
  return bahagian.join("");
}

/**
 * One SVG string: a white background (the quiet zone included) and one path of dark modules drawn with `currentColor`,
 * so the colour comes from CSS. The size is left to CSS (the `viewBox` keeps the square).
 */
export function svgQr(teks: string, pilihan: PilihanQr): string {
  const { data, size } = matriksQr(teks, pilihan.ecc);
  const z = pilihan.zonSenyap;
  const sisi = size + 2 * z;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-z} ${-z} ${sisi} ${sisi}" role="img" ` +
    `aria-label="${lepasXml(pilihan.label)}" shape-rendering="crispEdges">` +
    `<rect x="${-z}" y="${-z}" width="${sisi}" height="${sisi}" fill="white"/>` +
    `<path d="${laluanModul(data)}" fill="currentColor"/></svg>`
  );
}

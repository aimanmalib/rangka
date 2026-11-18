// tema.ts — org colour for the shell. Only plain hex colours pass, so a stored
// setting can never inject other CSS through the style attribute.
// The colour is also darkened until the text drawn on the bar stays readable.

import type { CSSProperties } from "react";

const hexSah = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/** Text colours drawn on the bar: `--kapur` and `--pensel` (kept equal to tokens.css by a test). */
export const WARNA_TEKS_BAR = { kapur: "#F3F5F2", pensel: "#F2B705" } as const;

/** WCAG AA for normal-size text. */
export const KONTRAS_MIN = 4.5;

type Rgb = readonly [number, number, number];

/** #rgb or #rrggbb only. */
export function warnaSah(warna: string): boolean {
  return hexSah.test(warna);
}

/** Valid #rgb / #rrggbb to channel values 0–255. */
function kePerRgb(warna: string): Rgb {
  const h = warna.slice(1);
  const penuh = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return [
    Number.parseInt(penuh.slice(0, 2), 16),
    Number.parseInt(penuh.slice(2, 4), 16),
    Number.parseInt(penuh.slice(4, 6), 16),
  ];
}

function keHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

/** WCAG 2.x relative luminance of a valid hex colour (0 = black, 1 = white). */
export function luminans(warna: string): number {
  const [r, g, b] = kePerRgb(warna).map((n) => {
    const c = n / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio between two hex colours (1 to 21). */
export function nisbahKontras(a: string, b: string): number {
  const la = luminans(a);
  const lb = luminans(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** True when both bar foregrounds reach the minimum ratio on this background. */
export function kontrasCukup(latar: string): boolean {
  return (
    nisbahKontras(latar, WARNA_TEKS_BAR.kapur) >= KONTRAS_MIN &&
    nisbahKontras(latar, WARNA_TEKS_BAR.pensel) >= KONTRAS_MIN
  );
}

/**
 * Valid hex to #rrggbb that passes `kontrasCukup`. A passing colour is only expanded
 * to six digits; otherwise it is mixed toward black in 1% steps (hue kept) until it passes.
 */
export function gelapkanHingga(warna: string): string {
  const asal = kePerRgb(warna);
  const awal = keHex(asal);
  if (kontrasCukup(awal)) return warna.length === 4 ? awal : warna;
  for (let langkah = 1; langkah <= 100; langkah++) {
    const faktor = 1 - langkah / 100;
    const calon = keHex(asal.map((n) => Math.round(n * faktor)) as unknown as Rgb);
    if (kontrasCukup(calon)) return calon;
  }
  return "#000000";
}

/** Style object that sets --papan; empty object when the colour is not valid. */
export function gayaTema(warna: string | undefined): CSSProperties {
  if (warna === undefined || !warnaSah(warna)) return {};
  return { ["--papan" as string]: gelapkanHingga(warna) } as CSSProperties;
}

// Scroll maths for keeping an element visible between the sticky top bar and a bottom bar. Pure: no DOM, no clock.
// WebKit ignores `scroll-margin` for this case, so callers measure and scroll the window themselves.

/** Edges of a box in viewport coordinates (as from `getBoundingClientRect`). */
export interface Tepi {
  atas: number;
  bawah: number;
}

/** Fallback gap in px when `--ruang-1` cannot be read from CSS (same size as that token). */
export const JARAK_LALAI = 8;

/**
 * How far to scroll the window (positive = down) so the box sits between `ruang.atas + jarak` and
 * `ruang.bawah - jarak`. 0 when it already does. A box taller than that space aligns its top.
 */
export function jarakTatal(sel: Tepi, ruang: Tepi, jarak: number): number {
  const atas = ruang.atas + jarak;
  const bawah = ruang.bawah - jarak;
  if (sel.bawah - sel.atas > bawah - atas || sel.atas < atas) return sel.atas - atas;
  return sel.bawah > bawah ? sel.bawah - bawah : 0;
}

/** A CSS length ("8px", "0.5rem") as px; `lalai` when it is empty or not a length. */
export function panjangPx(nilai: string, lalai: number): number {
  const m = /^\s*(-?\d+(?:\.\d+)?)(px|rem)\s*$/.exec(nilai);
  if (m === null) return lalai;
  return Number(m[1]) * (m[2] === "rem" ? 16 : 1);
}

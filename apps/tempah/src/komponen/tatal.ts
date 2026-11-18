// Scroll maths for keeping a chosen grid cell visible above the booking bar. Pure: no DOM, no clock.
// WebKit ignores `scroll-margin` for this case, so the panel measures and scrolls the window itself.

/** Edges of a box in viewport coordinates (as from `getBoundingClientRect`). */
export interface Tepi {
  atas: number;
  bawah: number;
}

/** Fallback gap in px when `--ruang-1` cannot be read from CSS (same size as that token). */
export const JARAK_LALAI = 8;

/**
 * How far to scroll the window (positive = down) so the cell sits between `ruang.atas + jarak` and
 * `ruang.bawah - jarak`. 0 when it already does. A cell taller than that space aligns its top.
 */
export function jarakTatal(sel: Tepi, ruang: Tepi, jarak: number): number {
  const atas = ruang.atas + jarak;
  const bawah = ruang.bawah - jarak;
  if (sel.bawah - sel.atas > bawah - atas || sel.atas < atas) return sel.atas - atas;
  return sel.bawah > bawah ? sel.bawah - bawah : 0;
}

/**
 * The cell to keep visible: the first clashing cell of the selection when `konflik(indeks)` says so,
 * else the cell tapped last (`sumberId:indeks`). `null` when there is nothing to show.
 * `denganSeterusnya` is true for a plain tap: the cell below is kept visible too.
 */
export function sasaranTatal(
  pilihan: { sumberId: string; dari: number; hingga: number } | null,
  konflik: (indeks: number) => boolean,
  ketukTerakhir: string | null,
): { kunci: string; denganSeterusnya: boolean } | null {
  if (pilihan !== null) {
    for (let i = pilihan.dari; i <= pilihan.hingga; i++) {
      if (konflik(i)) return { kunci: `${pilihan.sumberId}:${i}`, denganSeterusnya: false };
    }
  }
  return ketukTerakhir === null ? null : { kunci: ketukTerakhir, denganSeterusnya: true };
}

/** The area covering `a` and, when there is one, `b`: top of `a`, bottom of `b` (the cell below `a`). */
export function gabungKawasan(a: Tepi, b: Tepi | null): Tepi {
  return b === null ? a : { atas: Math.min(a.atas, b.atas), bawah: Math.max(a.bawah, b.bawah) };
}

/** A CSS length ("8px", "0.5rem") as px; `lalai` when it is empty or not a length. */
export function panjangPx(nilai: string, lalai: number): number {
  const m = /^\s*(-?\d+(?:\.\d+)?)(px|rem)\s*$/.exec(nilai);
  if (m === null) return lalai;
  return Number(m[1]) * (m[2] === "rem" ? 16 : 1);
}

/**
 * The top the sticky panel has once docked to the bottom of the screen (`tinggiSkrin - ofsetBawah - height`),
 * or its real top when it sits higher (in flow at the end of the page). WebKit can report a stale rect
 * right after the panel grew, so a top below the docked position is not trusted.
 */
export function atasPanelLekat(panel: Tepi, tinggiSkrin: number, ofsetBawah: number): number {
  return Math.min(panel.atas, tinggiSkrin - ofsetBawah - (panel.bawah - panel.atas));
}

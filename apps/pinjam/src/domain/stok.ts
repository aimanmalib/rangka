// Stock rule of Pinjam (spec pinjam-stok R1, R2). Pure: no imports, no clock reads, no DB.
// The caller passes "now" (`sekarang`) and the per-loan limit (`had`, from `tetapan.pinjaman.unitMaks`).

/** One loan of `bilangan` units of one item, in epoch ms. */
export interface PinjamanStok {
  bilangan: number;
  mulaPada: number;
  /** When the units came back; absent or `null` while they are still out. */
  dipulangkanPada?: number | null;
}

/** Back at `sekarang`: same rule as `statusPinjaman` in `tempoh.ts` (Pinjam R4). */
function sudahPulang(pinjaman: PinjamanStok, sekarang: number): boolean {
  const pulang = pinjaman.dipulangkanPada;
  return typeof pulang === "number" && pulang <= sekarang;
}

/** Units free at `sekarang`: `kuantiti` minus the units of every loan that is out, never below 0. Invalid `kuantiti` gives 0. */
export function stokTersedia(kuantiti: number, pinjaman: readonly PinjamanStok[], sekarang: number): number {
  if (!Number.isInteger(kuantiti) || kuantiti < 0) return 0;
  let keluar = 0;
  for (const p of pinjaman) {
    if (p.mulaPada <= sekarang && !sudahPulang(p, sekarang)) keluar += p.bilangan;
  }
  return Math.max(0, kuantiti - keluar);
}

/** True only for a whole `bilangan` of 1 ... `had` that is also within the units free at `sekarang`. */
export function bolehPinjam(
  kuantiti: number,
  pinjaman: readonly PinjamanStok[],
  bilangan: number,
  sekarang: number,
  had: number,
): boolean {
  return (
    Number.isInteger(bilangan) &&
    bilangan >= 1 &&
    bilangan <= had &&
    bilangan <= stokTersedia(kuantiti, pinjaman, sekarang)
  );
}

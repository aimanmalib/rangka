// Stock rule (pure: no DB, no clock reads). The caller passes "now" and the per-loan unit limit.

/** One loan of `bilangan` units of one item. */
export interface PinjamanStok {
  bilangan: number;
  mulaPada: number;
  /** When the units came back; absent or `null` while still out. */
  dipulangkanPada?: number | null;
}

function sedangKeluar(p: PinjamanStok, sekarang: number): boolean {
  if (p.mulaPada > sekarang) return false;
  const pulang = p.dipulangkanPada;
  return !(typeof pulang === "number" && pulang <= sekarang);
}

/** Units free at `sekarang`: `kuantiti` minus the units of every loan that is out. Never below 0; invalid `kuantiti` gives 0. */
export function stokTersedia(kuantiti: number, pinjaman: readonly PinjamanStok[], sekarang: number): number {
  if (!Number.isInteger(kuantiti) || kuantiti < 0) return 0;
  let keluar = 0;
  for (const p of pinjaman) if (sedangKeluar(p, sekarang)) keluar += p.bilangan;
  return Math.max(0, kuantiti - keluar);
}

/** True only for an integer `bilangan` of 1 ... min(`had`, free stock). `had` comes from `tetapan.pinjaman.unitMaks`. */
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

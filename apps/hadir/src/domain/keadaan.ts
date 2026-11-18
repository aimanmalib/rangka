// Effective state of a sesi (R2): decided from server time at the moment of each request.

const MS_SEMINIT = 60_000;

export type SebabTutup = "manual" | "tamat" | "belumMula";

export type Keadaan = { jenis: "dibuka" } | { jenis: "ditutup"; sebab: SebabTutup };

/** The fields of a sesi that decide its state. */
export interface InputKeadaan {
  status: "dibuka" | "ditutup";
  mula: number;
  panjangMinit: number;
}

/** The planned end: `mula + panjangMinit × 60000`. The instant a lazy close writes as `tamat`. Serves R2. */
export function tamatRancangan(sesi: Pick<InputKeadaan, "mula" | "panjangMinit">): number {
  return sesi.mula + sesi.panjangMinit * MS_SEMINIT;
}

/**
 * Open, or closed with the reason: `manual` (the stored status is `ditutup`; a sesi already swept by the lazy close
 * reads the same, the audit entry tells them apart), `tamat` (open, but `sekarang` is at or past the planned end), or
 * `belumMula` (open, but `sekarang < mula`, a clock set back). A stored `ditutup` wins over the others. Serves R2, R4.
 */
export function keadaanBerkesan(sesi: InputKeadaan, sekarang: number): Keadaan {
  if (sesi.status === "ditutup") return { jenis: "ditutup", sebab: "manual" };
  if (sekarang >= tamatRancangan(sesi)) return { jenis: "ditutup", sebab: "tamat" };
  if (sekarang < sesi.mula) return { jenis: "ditutup", sebab: "belumMula" };
  return { jenis: "dibuka" };
}

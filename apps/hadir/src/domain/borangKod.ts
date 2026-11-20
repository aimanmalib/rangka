// The check-in form (R7, R8, R14): the small state the server action answers with, and the rules the form applies in the
// browser. Pure: no DB, no React, no clock (the lockout countdown gets elapsed milliseconds from `performance.now()`).
// Nothing here ever holds the typed kod: a state names an outcome, never the value that was sent.

/** What the action answers. Serialisable, and free of the kod. `pada` is the check-in time, already formatted. */
export type KeadaanDaftar =
  | { jenis: "berjaya"; pada: string; status: "hadir" | "lewat" }
  | { jenis: "sudahHadir"; pada: string }
  | { jenis: "kodSalah" }
  | { jenis: "terkunci"; saat: number }
  | { jenis: "ditutup" }
  | { jenis: "belumMula" }
  | { jenis: "sibuk" }
  | { jenis: "tidakTersedia" }
  | { jenis: "gagalUmum" };

/** Every `jenis` a state can have, as a runtime list (tests walk it; the check below keeps it equal to the union). */
export const JENIS_KEADAAN = [
  "berjaya",
  "sudahHadir",
  "kodSalah",
  "terkunci",
  "ditutup",
  "belumMula",
  "sibuk",
  "tidakTersedia",
  "gagalUmum",
] as const satisfies readonly KeadaanDaftar["jenis"][];

// Compile-time only: this line stops compiling when a `jenis` is added to the union and not listed above.
const semuaJenisDisenarai: [Exclude<KeadaanDaftar["jenis"], (typeof JENIS_KEADAAN)[number]>] extends [never]
  ? true
  : never = true;
void semuaJenisDisenarai;

/** The shape of a `daftarMasuk` result that the mapping reads (structural, so the domain imports no service). */
export type HasilMentah =
  | { ok: true; sudahHadir: boolean; pada: number; status?: string }
  | { ok: false; ralat: string; param?: Readonly<Record<string, string | number>> };

/**
 * Map a service result to a state. `format` turns the check-in instant into text in the organisation's zone.
 * An unknown refusal key is a general failure, never shown raw. Unknown and other-organisation sesi (`tidakDijumpai`)
 * read as "not available", the same as the page.
 */
export function petakanHasil(hasil: HasilMentah, format: (ms: number) => string): KeadaanDaftar {
  if (hasil.ok) {
    if (hasil.sudahHadir) return { jenis: "sudahHadir", pada: format(hasil.pada) };
    return { jenis: "berjaya", pada: format(hasil.pada), status: hasil.status === "lewat" ? "lewat" : "hadir" };
  }
  switch (hasil.ralat) {
    case "ralat.hadir.kodSalah":
      return { jenis: "kodSalah" };
    case "ralat.hadir.terkunci": {
      const saat = Number(hasil.param?.saat);
      return Number.isFinite(saat) ? { jenis: "terkunci", saat: Math.max(1, Math.ceil(saat)) } : { jenis: "gagalUmum" };
    }
    case "ralat.hadir.sesiDitutup":
      return { jenis: "ditutup" };
    case "ralat.hadir.belumMula":
      return { jenis: "belumMula" };
    case "ralat.hadir.sibuk":
      return { jenis: "sibuk" };
    case "ralat.hadir.tidakDijumpai":
      return { jenis: "tidakTersedia" };
    default:
      return { jenis: "gagalUmum" };
  }
}

/** After these the form is replaced by the result: there is nothing left to submit. */
export function adaSelesai(k: KeadaanDaftar): boolean {
  return k.jenis === "berjaya" || k.jenis === "sudahHadir" || k.jenis === "ditutup" || k.jenis === "tidakTersedia";
}

/** Keep digits `0-9` only, at most `panjang` of them (paste, autofill and non-ASCII digits are cleaned the same way). */
export function tapisDigit(nilai: string, panjang: number): string {
  return nilai.replace(/[^0-9]/g, "").slice(0, Math.max(0, panjang));
}

/** Seconds left of a lockout, counted from when the answer arrived. Rounds up, so "0" only shows when it is over. */
export function bakiKunci(saatAwal: number, berlaluMs: number): number {
  return Math.max(0, Math.ceil(saatAwal - Math.max(0, berlaluMs) / 1000));
}

/** The check-in time as text: date and time in the organisation's zone and the page language, never the device zone. */
export function formatPada(ms: number, locale: string, zonMasa: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium", timeZone: zonMasa }).format(ms);
}

/** Message key and ICU params of the line that states each outcome (the "not available" state has its own two keys). */
export function mesejKeadaan(
  k: KeadaanDaftar,
  baki: number,
): { kunci: string; param?: Record<string, string | number> } {
  switch (k.jenis) {
    case "berjaya":
      return { kunci: "status.hadir.berjaya" };
    case "sudahHadir":
      return { kunci: "status.hadir.sudahHadir", param: { pada: k.pada } };
    case "kodSalah":
      return { kunci: "ralat.hadir.kodSalah" };
    case "terkunci":
      return { kunci: "ralat.hadir.terkunci", param: { saat: baki } };
    case "ditutup":
      return { kunci: "ralat.hadir.sesiDitutup" };
    case "belumMula":
      return { kunci: "ralat.hadir.belumMula" };
    case "sibuk":
      return { kunci: "ralat.hadir.sibuk" };
    case "tidakTersedia":
      return { kunci: "hadir.daftar.tidakTersedia.teks" };
    case "gagalUmum":
      return { kunci: "hadir.daftar.gagalUmum" };
  }
}

// Validation of a booking request coming from the browser (R6). Pure: no DB, no clock reads.
// Everything the client sends is untrusted. This checks shape only; the rules (hours, limits, overlap) stay in the service.

import { tarikhSah } from "./waktu";

export interface InputTempahan {
  sumberId: string;
  /** Local date, YYYY-MM-DD. */
  tarikh: string;
  /** Minutes since local midnight, whole numbers, `0 <= mulaSlot` and `tamatSlot <= 1440`. */
  mulaSlot: number;
  tamatSlot: number;
  /** Trimmed; `null` when empty. */
  tajuk: string | null;
}

export type HasilInput =
  | { ok: true; nilai: InputTempahan }
  | { ok: false; kunci: string; param?: Readonly<Record<string, number>> };

const MINIT_SEHARI = 24 * 60;
const PANJANG_ID_MAKS = 100;

function minitSah(nilai: unknown): nilai is number {
  return typeof nilai === "number" && Number.isInteger(nilai) && nilai >= 0 && nilai <= MINIT_SEHARI;
}

/** Number of characters as a person counts them (an emoji or accented letter is one), not UTF-16 units. */
export function panjangAksara(teks: string): number {
  return [...teks].length;
}

/** Shape check of a booking request. `panjangTajukMaks` comes from config, never from the client. */
export function semakInputTempahan(mentah: unknown, panjangTajukMaks: number): HasilInput {
  if (typeof mentah !== "object" || mentah === null) return { ok: false, kunci: "ralat.tempah.tidakDijumpai" };
  const m = mentah as Record<string, unknown>;

  const { sumberId, tarikh, mulaSlot, tamatSlot, tajuk } = m;
  if (typeof sumberId !== "string" || sumberId === "" || sumberId.length > PANJANG_ID_MAKS) {
    return { ok: false, kunci: "ralat.tempah.tidakDijumpai" };
  }
  if (typeof tarikh !== "string" || !tarikhSah(tarikh)) return { ok: false, kunci: "ralat.tempah.tarikhTidakSah" };
  if (!minitSah(mulaSlot) || !minitSah(tamatSlot)) return { ok: false, kunci: "ralat.tempah.masaTidakSah" };

  if (tajuk !== undefined && tajuk !== null && typeof tajuk !== "string") {
    return { ok: false, kunci: "ralat.tempah.tajukPanjang", param: { had: panjangTajukMaks } };
  }
  const bersih = typeof tajuk === "string" ? tajuk.trim() : "";
  if (panjangAksara(bersih) > panjangTajukMaks) {
    return { ok: false, kunci: "ralat.tempah.tajukPanjang", param: { had: panjangTajukMaks } };
  }
  return { ok: true, nilai: { sumberId, tarikh, mulaSlot, tamatSlot, tajuk: bersih === "" ? null : bersih } };
}

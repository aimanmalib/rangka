// Rows of the report export as CSV text (R13). Pure: no DB, no React. Local times come from `bacaanTempatan`.

import { bacaanTempatan } from "@rangka/teras";
import { janaCsv } from "./csv";

/** The fields of one exported tempahan (structurally the same as the service row). */
export interface BarisTempahanCsv {
  mula: number;
  tamat: number;
  nama_ms: string;
  nama_en: string;
  tajuk: string | null;
  status: string;
  penempah: string | null;
}

export interface TeksCsv {
  /** Header labels in column order: date, start, end, sumber, title, status, booker. */
  kepala: readonly [string, string, string, string, string, string, string];
  /** Status label per status key; an unknown key is written as it is. */
  status: Readonly<Record<string, string>>;
}

/** `HH:mm` of minutes since local midnight. */
function jamMinit(minitHari: number): string {
  const dua = (n: number) => String(n).padStart(2, "0");
  return `${dua(Math.floor(minitHari / 60))}:${dua(minitHari % 60)}`;
}

/**
 * CSV document of the rows: date (local start date), start and end (local `HH:mm`; a tempahan that ends on a later
 * date keeps its end time), sumber name in the locale, title, status label, booker.
 */
export function barisCsvLaporan(
  baris: readonly BarisTempahanCsv[],
  zon: string,
  locale: string,
  teks: TeksCsv,
): string {
  const isi = baris.map((b) => {
    const mula = bacaanTempatan(zon, b.mula);
    const tamat = bacaanTempatan(zon, b.tamat);
    return [
      mula.tarikh,
      jamMinit(mula.minitHari),
      jamMinit(tamat.minitHari),
      locale === "en" ? b.nama_en : b.nama_ms,
      b.tajuk,
      teks.status[b.status] ?? b.status,
      b.penempah,
    ];
  });
  return janaCsv(teks.kepala, isi);
}

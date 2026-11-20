// Fixtures for the tests of the report CSV (domain and service). Tests only. Invented data only; labels are markers, not
// product wording.

import type { BarisSesiEksport, TeksCsvHadir } from "../domain/laporanCsv";

export const KL = "Asia/Kuala_Lumpur";
export const NY = "America/New_York";

/** Labels as markers: a header cell is `<kind><index>`, a word is its own capitals. */
export function teksContoh(zon = KL, locale = "ms"): TeksCsvHadir {
  const kepala = (awalan: string, n: number) => Array.from({ length: n }, (_, i) => `${awalan}${i}`);
  return {
    locale,
    zon,
    jenisSesi: [{ kunci: "kelas", label: { ms: "Kelas", en: "Class" } }],
    kepala: { sesi: kepala("s", 12), orang: kepala("o", 5), kehadiran: kepala("k", 10) },
    muktamad: "MUKTAMAD",
    belumMuktamad: "BELUM",
    ya: "YA",
    status: { hadir: "HADIR", lewat: "LEWAT", tidakHadir: "TIADA" },
    peserta: { dijangka: "DIJANGKA", tambahan: "TAMBAHAN" },
  };
}

/** A final sesi of 30 minutes starting 09:00 in Kuala Lumpur on 2030-01-08. */
export function sesiContoh(ganti: Partial<BarisSesiEksport> = {}): BarisSesiEksport {
  return {
    sesiId: "s1",
    tajuk: "Kelas A",
    jenis: "kelas",
    mula: Date.UTC(2030, 0, 8, 1, 0),
    y: 4,
    hadir: 2,
    lewat: 1,
    tidakHadir: 1,
    tambahan: 2,
    peratus: 75,
    muktamad: true,
    tamat: Date.UTC(2030, 0, 8, 1, 30),
    ...ganti,
  };
}

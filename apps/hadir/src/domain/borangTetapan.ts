// The Hadir settings form as a pure function (R3, R12): the untrusted body from the browser (a `FormData` or a plain
// object) becomes a candidate for `skemaTetapanHadir`, plus the errors of the form limits. No DB, no Next, no clock.
// Nothing here decides whether a value is allowed by the attendance rules: that is the schema's job, and the schema's
// errors use the same field paths (`panjangKod`, `peranJangkaan`, `jenisSesi.2.label.ms` …) as the errors made here.
// A value that does not parse is kept as it came, so the schema refuses it under the field's own key, never as `NaN`.
// The generic readers (body, numbers, type rows with their form limits) live in `@rangka/teras`.

import { bacaBarisBerlabel, badanDari, nomborKetat, type RalatBorang } from "@rangka/teras";
import { kunciAngkaHadir, kunciRalatTetapanHadir } from "../tetapan/skema";

/** Form limits, read from `konfig.json` (`tetapan.borang`) by the caller. */
export interface HadBorangTetapanHadir {
  panjangLabelJenisMaks: number;
  bilJenisMaks: number;
}

export interface CalonTetapanHadir {
  /** The object to give `skemaTetapanHadir`. Fields that did not parse hold the original value. */
  calon: unknown;
  /** Form-limit errors. When this is not empty the settings must not be saved. */
  ralat: RalatBorang[];
}

/** Grace is a choice: "0" or "1". Anything else stays as it came, so the schema refuses it under `grace`. */
function graceDari(nilai: unknown): unknown {
  if (nilai === "0") return 0;
  if (nilai === "1") return 1;
  return nilai;
}

/**
 * Body fields: the numbers of `kunciAngkaHadir`, `grace` ("0" or "1"), `peranJangkaan` (one value per ticked role,
 * repeated), and the type rows as parallel lists `jenisKunci` (empty for a new row), `jenisMs`, `jenisEn`.
 * Existing keys are kept as they are, because sesi refer to them. A new row gets a key derived from its Malay label, or
 * its English label when that gives nothing, unique against the kept keys. Unknown role names are passed on for the
 * schema to refuse.
 */
export function bacaBorangTetapanHadir(mentah: unknown, had: HadBorangTetapanHadir): CalonTetapanHadir {
  const badan = badanDari(mentah);
  const { baris, ralat } = bacaBarisBerlabel(badan, {
    badan: { kunci: "jenisKunci", ms: "jenisMs", en: "jenisEn" },
    medan: "jenisSesi",
    had: { bilMaks: had.bilJenisMaks, panjangLabelMaks: had.panjangLabelJenisMaks },
    kunciRalat: {
      banyak: kunciRalatTetapanHadir.jenisBanyak,
      labelPanjang: kunciRalatTetapanHadir.labelPanjang,
      labelKosong: kunciRalatTetapanHadir.labelKosong,
    },
  });

  const calon: Record<string, unknown> = {};
  for (const nama of kunciAngkaHadir) calon[nama] = nomborKetat(badan.satu(nama));
  calon.grace = graceDari(badan.satu("grace"));
  calon.peranJangkaan = badan.banyak("peranJangkaan");
  calon.jenisSesi = baris;
  return { calon, ralat };
}

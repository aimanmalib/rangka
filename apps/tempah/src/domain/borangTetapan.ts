// The settings screen's forms, as pure functions (R3, R12): the untrusted body from the browser (a `FormData` or a plain
// object) becomes a candidate for `skemaTetapanTempah`, or the arguments of the sumber service. No DB, no Next, no
// clock. Nothing here decides whether a value is allowed by the booking rules: that is the schema and the services.
// A value that does not parse is kept as it came, so the schema rejects it under the field's own key, never as `NaN`.
// The generic readers (body, numbers, checkbox, text, type rows with their form limits) and the error types live in
// `@rangka/teras`.

import { bacaBarisBerlabel, badanDari, kotakTanda, nomborKetat, type RalatBorang, teksPangkas } from "@rangka/teras";

/** Form limits, read from `konfig.json` by the caller. */
export interface HadBorangTetapan {
  panjangLabelJenisMaks: number;
  bilJenisMaks: number;
}

const kunciRalat = {
  jenisBanyak: "ralat.tempah.tetapan.jenisBanyak",
  jenisLabelPanjang: "ralat.tempah.tetapan.jenisLabelPanjang",
  nama: "ralat.tempah.sumber.nama",
  jenis: "ralat.tempah.sumber.jenis",
  kapasiti: "ralat.tempah.sumber.kapasiti",
  tidakDijumpai: "ralat.tempah.tidakDijumpai",
} as const;

// ---------------------------------------------------------------------------
// Booking rules form
// ---------------------------------------------------------------------------

export interface CalonTetapan {
  /** The object to give `skemaTetapanTempah`. Fields that did not parse hold the original value. */
  calon: unknown;
  /** Form-limit errors. When this is not empty the settings must not be saved. */
  ralat: RalatBorang[];
}

/**
 * Body fields: `panjangSlotMinit`, `panjangMaksMinit`, `hariKeHadapan`, `perluKelulusan` (checkbox), and the type rows as
 * parallel lists `jenisKunci` (empty for a new row), `jenisMs`, `jenisEn`. Existing keys are kept as they are, because
 * sumber refer to them. A new row gets a key derived from its Malay label, or its English label when that gives nothing.
 */
export function bacaBorangTetapan(mentah: unknown, had: HadBorangTetapan): CalonTetapan {
  const badan = badanDari(mentah);
  const { baris, ralat } = bacaBarisBerlabel(badan, {
    badan: { kunci: "jenisKunci", ms: "jenisMs", en: "jenisEn" },
    medan: "jenisSumber",
    had: { bilMaks: had.bilJenisMaks, panjangLabelMaks: had.panjangLabelJenisMaks },
    kunciRalat: { banyak: kunciRalat.jenisBanyak, labelPanjang: kunciRalat.jenisLabelPanjang },
  });

  return {
    calon: {
      panjangSlotMinit: nomborKetat(badan.satu("panjangSlotMinit")),
      panjangMaksMinit: nomborKetat(badan.satu("panjangMaksMinit")),
      hariKeHadapan: nomborKetat(badan.satu("hariKeHadapan")),
      perluKelulusan: kotakTanda(badan.satu("perluKelulusan")),
      jenisSumber: baris,
    },
    ralat,
  };
}

// ---------------------------------------------------------------------------
// Sumber forms
// ---------------------------------------------------------------------------

export interface NilaiSumber {
  /** `null` creates a new sumber. */
  id: string | null;
  namaMs: string;
  namaEn: string;
  jenis: string;
  /** `null` = no capacity. */
  kapasiti: number | null;
}

export type HasilBacaSumber = { ok: true; nilai: NilaiSumber } | { ok: false; ralat: RalatBorang[] };

/** Empty or missing → `null`; a positive whole number → the number; anything else → `undefined` (invalid). */
function kapasitiDari(nilai: unknown): number | null | undefined {
  if (nilai === undefined || nilai === null) return null;
  if (typeof nilai === "string" && nilai.trim() === "") return null;
  const nombor = nomborKetat(nilai);
  return typeof nombor === "number" && Number.isSafeInteger(nombor) && nombor > 0 ? nombor : undefined;
}

/**
 * Body fields: `id` (empty or missing to create), `namaMs`, `namaEn`, `jenis`, `kapasiti`. Names are trimmed. The type is
 * checked against the settings by the service, not here. Name length is checked by the service too.
 */
export function bacaBorangSumber(mentah: unknown): HasilBacaSumber {
  const badan = badanDari(mentah);
  const ralat: RalatBorang[] = [];

  const idMentah = badan.satu("id");
  if (idMentah !== undefined && idMentah !== null && typeof idMentah !== "string") {
    ralat.push({ medan: "umum", kunci: kunciRalat.tidakDijumpai });
  }
  const id = teksPangkas(idMentah);

  const namaMs = teksPangkas(badan.satu("namaMs"));
  const namaEn = teksPangkas(badan.satu("namaEn"));
  if (namaMs === "" || namaEn === "") ralat.push({ medan: "nama", kunci: kunciRalat.nama });

  const jenis = teksPangkas(badan.satu("jenis"));
  if (jenis === "") ralat.push({ medan: "jenis", kunci: kunciRalat.jenis });

  const kapasiti = kapasitiDari(badan.satu("kapasiti"));
  if (kapasiti === undefined) ralat.push({ medan: "kapasiti", kunci: kunciRalat.kapasiti });

  if (ralat.length > 0 || kapasiti === undefined) return { ok: false, ralat };
  return { ok: true, nilai: { id: id === "" ? null : id, namaMs, namaEn, jenis, kapasiti } };
}

export type HasilBacaTogol = { ok: true; nilai: { id: string; aktif: boolean } } | { ok: false; ralat: RalatBorang[] };

/** `true` / "true" / "on" / "1" → true, `false` / "false" / "0" → false, anything else → `null`. */
function aktifDari(nilai: unknown): boolean | null {
  if (kotakTanda(nilai)) return true;
  return nilai === false || nilai === "false" || nilai === "0" ? false : null;
}

/** Body fields: `id` and `aktif` (the state to move to). */
export function bacaBorangTogol(mentah: unknown): HasilBacaTogol {
  const badan = badanDari(mentah);
  const id = teksPangkas(badan.satu("id"));
  const aktif = aktifDari(badan.satu("aktif"));
  if (id === "" || aktif === null) return { ok: false, ralat: [{ medan: "umum", kunci: kunciRalat.tidakDijumpai }] };
  return { ok: true, nilai: { id, aktif } };
}

// The settings screen's forms, as pure functions (R3, R12): the untrusted body from the browser (a `FormData` or a plain
// object) becomes a candidate for `skemaTetapanTempah`, or the arguments of the sumber service. No DB, no Next, no
// clock. Nothing here decides whether a value is allowed by the booking rules: that is the schema and the services.
// A value that does not parse is kept as it came, so the schema rejects it under the field's own key, never as `NaN`.

/** Values that fill the placeholders of an error message. */
export type NilaiRalat = Readonly<Record<string, string | number>>;

/** A field error the screen shows under the field. `medan` is a path such as `panjangSlotMinit` or `jenisSumber.2.label.ms`. */
export interface RalatBorang {
  medan: string;
  /** A `ralat.*` message key. */
  kunci: string;
  nilai?: NilaiRalat;
}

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
// Reading the body
// ---------------------------------------------------------------------------

interface Badan {
  satu(nama: string): unknown;
  banyak(nama: string): unknown[];
}

/** A `FormData` or a plain object as one reader. Anything else reads as an empty body. */
function badanDari(mentah: unknown): Badan {
  if (typeof FormData !== "undefined" && mentah instanceof FormData) {
    return { satu: (n) => mentah.get(n) ?? undefined, banyak: (n) => mentah.getAll(n) };
  }
  const objek: Record<string, unknown> =
    typeof mentah === "object" && mentah !== null && !Array.isArray(mentah) ? (mentah as Record<string, unknown>) : {};
  return {
    satu: (n) => objek[n],
    banyak: (n) => {
      const nilai = objek[n];
      if (Array.isArray(nilai)) return nilai;
      return nilai === undefined ? [] : [nilai];
    },
  };
}

/** Longest run of digits read as a number: stays below `Number.MAX_SAFE_INTEGER`. */
const digitMaks = 15;
const hanyaDigit = new RegExp(`^[0-9]{1,${digitMaks}}$`);

/**
 * A whole number from text. "30" and " 30 " give 30; "", "3.5", "1e2", "-1", "30x" and anything longer than 15 digits
 * stay as the original text, so the schema refuses them. A number is passed on as it is (the schema checks it).
 */
export function nomborKetat(nilai: unknown): unknown {
  if (typeof nilai !== "string") return nilai;
  const teks = nilai.trim();
  return hanyaDigit.test(teks) ? Number(teks) : nilai;
}

/** A checkbox: ticked when present as `true`, "on", "true" or "1". Absent means not ticked. */
function kotakTanda(nilai: unknown): boolean {
  return nilai === true || nilai === "on" || nilai === "true" || nilai === "1";
}

function teksPangkas(nilai: unknown): string {
  return typeof nilai === "string" ? nilai.trim() : "";
}

function panjangAksara(teks: string): number {
  return [...teks].length;
}

// ---------------------------------------------------------------------------
// Resource type keys
// ---------------------------------------------------------------------------

/** Lowercase `a-z0-9-` from a label: accents dropped, any other run of characters becomes one hyphen. Can be empty. */
export function slugKunci(teks: string): string {
  return teks
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * One key per label, in order. A key is the label's slug, `jenis-<n>` when that is empty (`n` is the row number in
 * `nomor`, or the position in `label` when not given), and gets a numeric suffix until it is unused. The result is
 * unique, never empty, matches `^[a-z0-9-]+$` and differs from every key in `sedia`.
 */
export function turunSemuaKunci(
  label: readonly string[],
  sedia: readonly string[] = [],
  nomor: readonly number[] = [],
): string[] {
  const guna = new Set(sedia);
  return label.map((teks, i) => {
    const asas = slugKunci(teks) || `jenis-${nomor[i] ?? i + 1}`;
    let kunci = asas;
    for (let n = 2; guna.has(kunci); n++) kunci = `${asas}-${n}`;
    guna.add(kunci);
    return kunci;
  });
}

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
  const kunci = badan.banyak("jenisKunci").map(teksPangkas);
  const ms = badan.banyak("jenisMs").map(teksPangkas);
  const en = badan.banyak("jenisEn").map(teksPangkas);
  const bil = Math.max(kunci.length, ms.length, en.length);

  const baris = Array.from({ length: bil }, (_, i) => ({
    nombor: i + 1,
    kunci: kunci[i] ?? "",
    ms: ms[i] ?? "",
    en: en[i] ?? "",
  }));
  const diberi = baris.map((b) => b.kunci).filter((k) => k !== "");
  const baharu = baris.filter((b) => b.kunci === "");
  const diturunkan = turunSemuaKunci(
    baharu.map((b) => (slugKunci(b.ms) !== "" ? b.ms : b.en)),
    diberi,
    baharu.map((b) => b.nombor),
  );
  let ke = 0;
  const jenisSumber = baris.map((b) => ({
    kunci: b.kunci !== "" ? b.kunci : (diturunkan[ke++] ?? ""),
    label: { ms: b.ms, en: b.en },
  }));

  const ralat: RalatBorang[] = [];
  if (bil > had.bilJenisMaks) {
    ralat.push({ medan: "jenisSumber", kunci: kunciRalat.jenisBanyak, nilai: { had: had.bilJenisMaks } });
  }
  baris.forEach((b, i) => {
    for (const bahasa of ["ms", "en"] as const) {
      if (panjangAksara(b[bahasa]) > had.panjangLabelJenisMaks) {
        ralat.push({
          medan: `jenisSumber.${i}.label.${bahasa}`,
          kunci: kunciRalat.jenisLabelPanjang,
          nilai: { had: had.panjangLabelJenisMaks },
        });
      }
    }
  });

  return {
    calon: {
      panjangSlotMinit: nomborKetat(badan.satu("panjangSlotMinit")),
      panjangMaksMinit: nomborKetat(badan.satu("panjangMaksMinit")),
      hariKeHadapan: nomborKetat(badan.satu("hariKeHadapan")),
      perluKelulusan: kotakTanda(badan.satu("perluKelulusan")),
      jenisSumber,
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

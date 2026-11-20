// Readers and error helpers for an app's settings forms (R3, R12), shared by Tempah and Hadir. Pure and browser-safe:
// no DB, no Next, no clock. The untrusted body from the browser (a `FormData` or a plain object) is read field by field.
// A value that does not parse is kept as it came, so the app's schema rejects it under the field's own key, never as `NaN`.
// What a value may be (limits, rules) is the app's business, not this file's. Also here: the type-row reader with its
// form-limit errors, the error de-duplicator and the "no access" result.

import { panjangAksara } from "./teks";

/** Values that fill the placeholders of an error message. */
export type NilaiRalat = Readonly<Record<string, string | number>>;

/** A field error the screen shows under the field. `medan` is a path such as `panjangKod` or `jenisSesi.2.label.ms`. */
export interface RalatBorang {
  medan: string;
  /** A `ralat.*` message key. */
  kunci: string;
  nilai?: NilaiRalat;
}

// ---------------------------------------------------------------------------
// Reading the body
// ---------------------------------------------------------------------------

/** One field or all the values of a repeated field. */
export interface Badan {
  satu(nama: string): unknown;
  banyak(nama: string): unknown[];
}

/** A `FormData` or a plain object as one reader. Anything else reads as an empty body. */
export function badanDari(mentah: unknown): Badan {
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
export function kotakTanda(nilai: unknown): boolean {
  return nilai === true || nilai === "on" || nilai === "true" || nilai === "1";
}

/** Text without surrounding spaces; anything that is not text reads as an empty string. */
export function teksPangkas(nilai: unknown): string {
  return typeof nilai === "string" ? nilai.trim() : "";
}

// ---------------------------------------------------------------------------
// Keys of list rows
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
// Rows with a key and a label in both languages (a list of types)
// ---------------------------------------------------------------------------

/** One row of such a list, as the app's schema wants it. */
export interface BarisBerlabel {
  kunci: string;
  label: { ms: string; en: string };
}

export interface HasilBarisBerlabel {
  baris: BarisBerlabel[];
  /** Form-limit errors. When this is not empty the settings must not be saved. */
  ralat: RalatBorang[];
}

export interface PilihanBarisBerlabel {
  /** Names of the three parallel body fields, for example `{ kunci: "jenisKunci", ms: "jenisMs", en: "jenisEn" }`. */
  badan: { kunci: string; ms: string; en: string };
  /** Field path of the list in the candidate and in errors, for example `jenisSesi`. */
  medan: string;
  had: { bilMaks: number; panjangLabelMaks: number };
  kunciRalat: {
    /** Too many rows, at `medan`, with `{had}`. */
    banyak: string;
    /** A label too long, at `<medan>.<i>.label.<ms|en>`, with `{had}`. */
    labelPanjang: string;
    /** An empty label, same path, no values. When not given, empty labels are left to the app's schema. */
    labelKosong?: string;
  };
}

/**
 * The type rows of a form as `{ kunci, label: { ms, en } }`. The body holds three parallel lists; the longest sets the
 * row count. A key that was given is kept as it is (other records refer to it). A new row (empty key) gets a key from
 * its Malay label, or its English label when that gives nothing, unique against the kept keys and the other new ones.
 * Errors, in this order: the row count, then for each row the Malay and the English label.
 */
export function bacaBarisBerlabel(badan: Badan, p: PilihanBarisBerlabel): HasilBarisBerlabel {
  const kunci = badan.banyak(p.badan.kunci).map(teksPangkas);
  const ms = badan.banyak(p.badan.ms).map(teksPangkas);
  const en = badan.banyak(p.badan.en).map(teksPangkas);
  const bil = Math.max(kunci.length, ms.length, en.length);

  const mentah = Array.from({ length: bil }, (_, i) => ({
    nombor: i + 1,
    kunci: kunci[i] ?? "",
    ms: ms[i] ?? "",
    en: en[i] ?? "",
  }));
  const diberi = mentah.map((b) => b.kunci).filter((k) => k !== "");
  const baharu = mentah.filter((b) => b.kunci === "");
  const diturunkan = turunSemuaKunci(
    baharu.map((b) => (slugKunci(b.ms) !== "" ? b.ms : b.en)),
    diberi,
    baharu.map((b) => b.nombor),
  );
  let ke = 0;
  const baris = mentah.map((b) => ({
    kunci: b.kunci !== "" ? b.kunci : (diturunkan[ke++] ?? ""),
    label: { ms: b.ms, en: b.en },
  }));

  const ralat: RalatBorang[] = [];
  if (bil > p.had.bilMaks) {
    ralat.push({ medan: p.medan, kunci: p.kunciRalat.banyak, nilai: { had: p.had.bilMaks } });
  }
  mentah.forEach((b, i) => {
    for (const bahasa of ["ms", "en"] as const) {
      const medan = `${p.medan}.${i}.label.${bahasa}`;
      if (b[bahasa] === "" && p.kunciRalat.labelKosong !== undefined) {
        ralat.push({ medan, kunci: p.kunciRalat.labelKosong });
      } else if (b[bahasa] !== "" && panjangAksara(b[bahasa]) > p.had.panjangLabelMaks) {
        ralat.push({ medan, kunci: p.kunciRalat.labelPanjang, nilai: { had: p.had.panjangLabelMaks } });
      }
    }
  });
  return { baris, ralat };
}

// ---------------------------------------------------------------------------
// Showing errors
// ---------------------------------------------------------------------------

/** The same field, key and values once, in order. A schema can report one field several times. */
export function ralatUnik(ralat: readonly RalatBorang[]): RalatBorang[] {
  const dilihat = new Set<string>();
  return ralat.filter((r) => {
    const tanda = `${r.medan}|${r.kunci}|${JSON.stringify(r.nilai ?? null)}`;
    if (dilihat.has(tanda)) return false;
    dilihat.add(tanda);
    return true;
  });
}

/** The refusal of a role without permission: one whole-form error, no field hint. */
export function ralatTiadaAkses(): { ok: false; ralat: RalatBorang[] } {
  return { ok: false, ralat: [{ medan: "umum", kunci: "ralat.tiadaAkses" }] };
}

/** Errors by field path (`panjangKod`, `jenisSesi.2.label.ms`, `umum` …). */
export type PetaMedan = Readonly<Record<string, readonly RalatBorang[]>>;

/** Group errors by exact field path, keeping their order. */
export function petaRalat(ralat: readonly RalatBorang[]): PetaMedan {
  const peta: Record<string, RalatBorang[]> = {};
  for (const r of ralat) {
    const senarai = peta[r.medan] ?? [];
    senarai.push(r);
    peta[r.medan] = senarai;
  }
  return peta;
}

/** The errors of exactly this field path. */
export function ralatMedan(peta: PetaMedan, medan: string): readonly RalatBorang[] {
  return peta[medan] ?? [];
}

/**
 * Values for a message. The service gives both labels of a type that is still in use (`labelMs`, `labelEn`);
 * the message wants `{label}` in the language of the screen.
 */
export function paramRalat(locale: string, nilai?: NilaiRalat): Record<string, string | number> {
  const param: Record<string, string | number> = { ...nilai };
  const label = locale === "en" ? nilai?.labelEn : nilai?.labelMs;
  if (label !== undefined) param.label = label;
  return param;
}

// The Hadir settings form as a pure function (R3, R12): numbers, grace choice, roles, sesi type rows with their keys,
// form-limit errors with field paths, and unknown values passed on to the schema. Bodies are built from fixture
// settings (the loaded defaults); no default number is asserted.

import { describe, expect, it } from "vitest";
import {
  hadTetapanHadir,
  kunciAngkaHadir,
  kunciRalatTetapanHadir,
  skemaTetapanHadir,
  type TetapanHadir,
} from "../tetapan/skema";
import { tetapanHadirContoh } from "../ujian/fixture";
import { bacaBorangTetapanHadir, type HadBorangTetapanHadir } from "./borangTetapan";

const had: HadBorangTetapanHadir = { panjangLabelJenisMaks: 12, bilJenisMaks: 4 };

const jenisA = { kunci: "jenis-a", label: { ms: "Jenis A", en: "Type A" } };
const jenisB = { kunci: "jenis-b", label: { ms: "Jenis B", en: "Type B" } };
const tetapan = () => tetapanHadirContoh({ jenisSesi: [jenisA, jenisB] });

/** The body a browser sends for these settings (strings, like a form). */
function badanDari(t: TetapanHadir, ganti: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ...Object.fromEntries(kunciAngkaHadir.map((n) => [n, String(t[n])])),
    grace: String(t.grace),
    peranJangkaan: t.peranJangkaan,
    jenisKunci: t.jenisSesi.map((j) => j.kunci),
    jenisMs: t.jenisSesi.map((j) => j.label.ms),
    jenisEn: t.jenisSesi.map((j) => j.label.en),
    ...ganti,
  };
}

const baca = (ganti: Record<string, unknown> = {}) => bacaBorangTetapanHadir(badanDari(tetapan(), ganti), had);
const isu = (calon: unknown) => {
  const hasil = skemaTetapanHadir.safeParse(calon);
  return hasil.success ? [] : hasil.error.issues;
};
const jenisDari = (r: ReturnType<typeof baca>) => (r.calon as TetapanHadir).jenisSesi;

describe("bacaBorangTetapanHadir: the whole form", () => {
  it("turns a valid body into settings the schema accepts, unchanged", () => {
    const asal = tetapan();
    const { calon, ralat } = bacaBorangTetapanHadir(badanDari(asal), had);
    expect(ralat).toEqual([]);
    expect(skemaTetapanHadir.parse(calon)).toEqual(asal);
  });

  it("reads a FormData the same way, with repeated fields", () => {
    const asal = tetapanHadirContoh({ grace: 0, peranJangkaan: ["staf", "pengguna"], jenisSesi: [jenisA, jenisB] });
    const badan = new FormData();
    for (const n of kunciAngkaHadir) badan.set(n, String(asal[n]));
    badan.set("grace", "0");
    for (const r of asal.peranJangkaan) badan.append("peranJangkaan", r);
    for (const j of asal.jenisSesi) {
      badan.append("jenisKunci", j.kunci);
      badan.append("jenisMs", j.label.ms);
      badan.append("jenisEn", j.label.en);
    }
    expect(skemaTetapanHadir.parse(bacaBorangTetapanHadir(badan, had).calon)).toEqual(asal);
  });

  it("reads a body that is not an object as an empty form, which the schema refuses", () => {
    for (const mentah of [null, undefined, "x", 3, []]) {
      expect(isu(bacaBorangTetapanHadir(mentah, had).calon).length).toBeGreaterThan(0);
    }
  });
});

describe("numbers", () => {
  it.each(kunciAngkaHadir)("a malformed %s comes back from the schema under its own field", (medan) => {
    for (const buruk of ["", "3.5", "1e2", " 30x", "-2"]) {
      const { calon } = baca({ [medan]: buruk });
      const masalah = isu(calon).filter((i) => i.path[0] === medan);
      expect(masalah.length, `${medan}=${buruk}`).toBeGreaterThan(0);
      expect(masalah.every((i) => i.path.join(".") === medan)).toBe(true);
    }
  });

  it("reads text with spaces as the number, and a value outside the bounds is left to the schema", () => {
    const asal = tetapan();
    const { calon } = baca({ saatPutaran: ` ${asal.saatPutaran} ` });
    expect((calon as TetapanHadir).saatPutaran).toBe(asal.saatPutaran);
    const luar = baca({ saatPutaran: String(hadTetapanHadir.saatPutaran.maks + 1) });
    expect((luar.calon as TetapanHadir).saatPutaran).toBe(hadTetapanHadir.saatPutaran.maks + 1);
    expect(isu(luar.calon).map((i) => i.path.join("."))).toContain("saatPutaran");
    expect(luar.ralat).toEqual([]);
  });
});

describe("grace", () => {
  it('reads the choice "0" and "1" as numbers', () => {
    expect((baca({ grace: "0" }).calon as TetapanHadir).grace).toBe(0);
    expect((baca({ grace: "1" }).calon as TetapanHadir).grace).toBe(1);
  });

  it.each(["2", "", "ya", "-1", " 1", undefined, "1.0"])("keeps %j so the schema refuses it under grace", (nilai) => {
    const { calon } = baca({ grace: nilai });
    expect(isu(calon).map((i) => [i.path.join("."), i.message])).toContainEqual([
      "grace",
      kunciRalatTetapanHadir.grace,
    ]);
  });
});

describe("expected roles", () => {
  it("reads repeated values and a single value", () => {
    expect((baca({ peranJangkaan: ["staf", "pengguna"] }).calon as TetapanHadir).peranJangkaan).toEqual([
      "staf",
      "pengguna",
    ]);
    expect((baca({ peranJangkaan: "staf" }).calon as TetapanHadir).peranJangkaan).toEqual(["staf"]);
  });

  it("none ticked is an empty list, refused by the schema under peranJangkaan", () => {
    const { calon } = baca({ peranJangkaan: undefined });
    expect((calon as TetapanHadir).peranJangkaan).toEqual([]);
    expect(isu(calon).map((i) => [i.path.join("."), i.message])).toContainEqual([
      "peranJangkaan",
      kunciRalatTetapanHadir.peranan,
    ]);
  });

  it("an unknown role and a repeated role are kept for the schema to refuse", () => {
    const { calon } = baca({ peranJangkaan: ["staf", "juruaudit", "staf"] });
    expect((calon as TetapanHadir).peranJangkaan).toEqual(["staf", "juruaudit", "staf"]);
    const masalah = isu(calon);
    expect(masalah.length).toBeGreaterThan(0);
    expect(masalah.every((i) => i.message === kunciRalatTetapanHadir.peranan)).toBe(true);
  });
});

describe("sesi type rows", () => {
  it("trims labels and keys and keeps existing keys as they are, even when the label changes", () => {
    const r = baca({
      jenisKunci: [" jenis-a ", "jenis-b"],
      jenisMs: ["  Baharu A  ", "Jenis B"],
      jenisEn: ["New A ", " Type B"],
    });
    expect(jenisDari(r)).toEqual([
      { kunci: "jenis-a", label: { ms: "Baharu A", en: "New A" } },
      { kunci: "jenis-b", label: { ms: "Jenis B", en: "Type B" } },
    ]);
  });

  it("gives a new row a key derived from its label, unique against the kept keys and the other new rows", () => {
    const r = baca({
      jenisKunci: ["jenis-a", "jenis-b", "", ""],
      jenisMs: ["Jenis A", "Jenis B", "Jenis A", "Studio Seni"],
      jenisEn: ["Type A", "Type B", "Type A again", "Art Studio"],
    });
    expect(jenisDari(r).map((j) => j.kunci)).toEqual(["jenis-a", "jenis-b", "jenis-a-2", "studio-seni"]);
    expect(skemaTetapanHadir.safeParse(r.calon).success).toBe(true);
  });

  it("derives from the English label when the Malay one gives no letters, and falls back to jenis-<n>", () => {
    const r = baca({
      jenisKunci: ["jenis-a", "", ""],
      jenisMs: ["Jenis A", "!!!", "???"],
      jenisEn: ["Type A", "Hall", "???"],
    });
    expect(jenisDari(r).map((j) => j.kunci)).toEqual(["jenis-a", "hall", "jenis-3"]);
  });

  it("an empty list is left empty for the schema to refuse under jenisSesi", () => {
    const r = baca({ jenisKunci: [], jenisMs: [], jenisEn: [] });
    expect(jenisDari(r)).toEqual([]);
    expect(r.ralat).toEqual([]);
    expect(isu(r.calon).map((i) => i.path.join("."))).toContain("jenisSesi");
  });

  it("two rows with the same kept key are passed on for the schema to refuse", () => {
    const r = baca({ jenisKunci: ["jenis-a", "jenis-a"], jenisMs: ["A", "B"], jenisEn: ["A", "B"] });
    expect(isu(r.calon).map((i) => [i.path.join("."), i.message])).toContainEqual([
      "jenisSesi",
      kunciRalatTetapanHadir.jenis,
    ]);
  });
});

describe("form limits", () => {
  it("reports an empty label on its own field path, for each language", () => {
    const r = baca({ jenisKunci: ["jenis-a", ""], jenisMs: ["Jenis A", ""], jenisEn: ["", "Only English"] });
    expect(r.ralat).toEqual([
      { medan: "jenisSesi.0.label.en", kunci: kunciRalatTetapanHadir.labelKosong },
      { medan: "jenisSesi.1.label.ms", kunci: kunciRalatTetapanHadir.labelKosong },
    ]);
    // The same paths are the ones the schema uses for its own error on that label.
    expect(isu(r.calon).map((i) => i.path.join("."))).toEqual(
      expect.arrayContaining(["jenisSesi.0.label.en", "jenisSesi.1.label.ms"]),
    );
  });

  it("reports a label over the limit with the limit as a value", () => {
    const panjang = "x".repeat(had.panjangLabelJenisMaks + 1);
    const r = baca({ jenisKunci: ["jenis-a", "jenis-b"], jenisMs: [panjang, "Jenis B"], jenisEn: ["Type A", panjang] });
    expect(r.ralat).toEqual([
      {
        medan: "jenisSesi.0.label.ms",
        kunci: kunciRalatTetapanHadir.labelPanjang,
        nilai: { had: had.panjangLabelJenisMaks },
      },
      {
        medan: "jenisSesi.1.label.en",
        kunci: kunciRalatTetapanHadir.labelPanjang,
        nilai: { had: had.panjangLabelJenisMaks },
      },
    ]);
  });

  it("reports too many rows on the list, with the limit as a value", () => {
    const banyak = Array.from({ length: had.bilJenisMaks + 1 }, (_, i) => `J${i}`);
    expect(baca({ jenisKunci: [], jenisMs: banyak, jenisEn: banyak }).ralat).toEqual([
      { medan: "jenisSesi", kunci: kunciRalatTetapanHadir.jenisBanyak, nilai: { had: had.bilJenisMaks } },
    ]);
  });

  it("a label exactly at the limit is fine, counted in characters", () => {
    const sempadan = "é".repeat(had.panjangLabelJenisMaks);
    expect(baca({ jenisKunci: ["jenis-a"], jenisMs: [sempadan], jenisEn: ["A"] }).ralat).toEqual([]);
  });
});

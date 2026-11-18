// The settings forms as pure functions (R3, R12): strict numbers, checkbox, type rows with their keys, the sumber form.
// Bodies are built from fixture settings; no default number is asserted.

import { describe, expect, it } from "vitest";
import { kunciRalatTetapan, skemaTetapanTempah, type TetapanTempah } from "../tetapan/skema";
import { tetapanTempahContoh } from "../ujian/fixture";
import {
  bacaBorangSumber,
  bacaBorangTetapan,
  bacaBorangTogol,
  type HadBorangTetapan,
  nomborKetat,
  slugKunci,
  turunSemuaKunci,
} from "./borangTetapan";

const had: HadBorangTetapan = { panjangLabelJenisMaks: 12, bilJenisMaks: 4 };

/** The body a browser sends for these settings (strings, like a form). */
function badanDari(t: TetapanTempah, ganti: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    panjangSlotMinit: String(t.panjangSlotMinit),
    panjangMaksMinit: String(t.panjangMaksMinit),
    hariKeHadapan: String(t.hariKeHadapan),
    perluKelulusan: t.perluKelulusan,
    jenisKunci: t.jenisSumber.map((j) => j.kunci),
    jenisMs: t.jenisSumber.map((j) => j.label.ms),
    jenisEn: t.jenisSumber.map((j) => j.label.en),
    ...ganti,
  };
}

const jenisA = { kunci: "jenis-a", label: { ms: "Jenis A", en: "Type A" } };
const jenisB = { kunci: "jenis-b", label: { ms: "Jenis B", en: "Type B" } };
const tetapan = () => tetapanTempahContoh({ jenisSumber: [jenisA, jenisB] });

describe("nomborKetat", () => {
  it.each([
    ["30", 30],
    [" 30 ", 30],
    ["0", 0],
    ["007", 7],
    [42, 42],
  ])("reads %j as %j", (masuk, jangka) => {
    expect(nomborKetat(masuk)).toBe(jangka);
  });

  it.each(["", "  ", "3.5", "1e2", " 30x", "-1", "+5", "0x10", "1,000", "٣٠", "9999999999999999"])(
    "keeps %j as it is, so the schema refuses it",
    (masuk) => {
      expect(nomborKetat(masuk)).toBe(masuk);
    },
  );

  it("never produces NaN", () => {
    for (const masuk of ["", "x", "1e2", undefined, null]) expect(Number.isNaN(nomborKetat(masuk))).toBe(false);
  });
});

describe("bacaBorangTetapan: numbers and checkbox", () => {
  it("turns a valid body into settings the schema accepts, unchanged", () => {
    const asal = tetapan();
    const { calon, ralat } = bacaBorangTetapan(badanDari(asal), had);
    expect(ralat).toEqual([]);
    expect(skemaTetapanTempah.parse(calon)).toEqual(asal);
  });

  it("reads a FormData the same way (a checkbox is present only when ticked)", () => {
    const asal = tetapanTempahContoh({ perluKelulusan: true, jenisSumber: [jenisA, jenisB] });
    const badan = new FormData();
    badan.set("panjangSlotMinit", String(asal.panjangSlotMinit));
    badan.set("panjangMaksMinit", String(asal.panjangMaksMinit));
    badan.set("hariKeHadapan", String(asal.hariKeHadapan));
    badan.set("perluKelulusan", "on");
    for (const j of asal.jenisSumber) {
      badan.append("jenisKunci", j.kunci);
      badan.append("jenisMs", j.label.ms);
      badan.append("jenisEn", j.label.en);
    }
    expect(skemaTetapanTempah.parse(bacaBorangTetapan(badan, had).calon)).toEqual(asal);

    badan.delete("perluKelulusan");
    expect(skemaTetapanTempah.parse(bacaBorangTetapan(badan, had).calon).perluKelulusan).toBe(false);
  });

  it.each([
    ["panjangSlotMinit", kunciRalatTetapan.panjangSlot],
    ["panjangMaksMinit", kunciRalatTetapan.panjangMaks],
    ["hariKeHadapan", kunciRalatTetapan.hariKeHadapan],
  ])("a malformed %s comes back from the schema under its own key", (medan, kunci) => {
    for (const buruk of ["", "3.5", "1e2", " 30x", "-2"]) {
      const { calon } = bacaBorangTetapan(badanDari(tetapan(), { [medan]: buruk }), had);
      const hasil = skemaTetapanTempah.safeParse(calon);
      expect(hasil.success).toBe(false);
      const isu = hasil.success ? [] : hasil.error.issues.filter((i) => i.path[0] === medan);
      expect(isu.length).toBeGreaterThan(0);
      expect(isu.every((i) => i.message === kunci)).toBe(true);
    }
  });

  it("reads the checkbox from true, on, true-text and 1; anything else or absent is not ticked", () => {
    const baca = (nilai: unknown) =>
      (bacaBorangTetapan(badanDari(tetapan(), { perluKelulusan: nilai }), had).calon as TetapanTempah).perluKelulusan;
    for (const nilai of [true, "on", "true", "1"]) expect(baca(nilai)).toBe(true);
    for (const nilai of [false, "", "off", "0", undefined, "ya"]) expect(baca(nilai)).toBe(false);
  });

  it("reads a body that is not an object as an empty form, which the schema refuses", () => {
    for (const mentah of [null, undefined, "x", 3, []]) {
      const { calon } = bacaBorangTetapan(mentah, had);
      expect(skemaTetapanTempah.safeParse(calon).success).toBe(false);
    }
  });
});

describe("bacaBorangTetapan: resource type rows", () => {
  const baca = (ganti: Record<string, unknown>) => bacaBorangTetapan(badanDari(tetapan(), ganti), had);
  const jenisDari = (r: ReturnType<typeof baca>) => (r.calon as TetapanTempah).jenisSumber;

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

  it("gives a new row a key derived from its label, unique against the other keys", () => {
    const r = baca({
      jenisKunci: ["jenis-a", "jenis-b", "", ""],
      jenisMs: ["Jenis A", "Jenis B", "Jenis A", "Studio Seni"],
      jenisEn: ["Type A", "Type B", "Type A again", "Art Studio"],
    });
    expect(jenisDari(r).map((j) => j.kunci)).toEqual(["jenis-a", "jenis-b", "jenis-a-2", "studio-seni"]);
    expect(skemaTetapanTempah.safeParse(r.calon).success).toBe(true);
  });

  it("derives from the English label when the Malay one gives no letters, and falls back to jenis-<n>", () => {
    const r = baca({
      jenisKunci: ["jenis-a", "", ""],
      jenisMs: ["Jenis A", "!!!", "???"],
      jenisEn: ["Type A", "Hall", "???"],
    });
    expect(jenisDari(r).map((j) => j.kunci)).toEqual(["jenis-a", "hall", "jenis-3"]);
  });

  it("a row with an empty label stays in the list, so the schema reports that row's label", () => {
    const r = baca({ jenisKunci: ["jenis-a", ""], jenisMs: ["Jenis A", ""], jenisEn: ["Type A", "Only English"] });
    const hasil = skemaTetapanTempah.safeParse(r.calon);
    expect(hasil.success).toBe(false);
    const isu = hasil.success ? [] : hasil.error.issues;
    expect(isu.map((i) => i.path.join("."))).toContain("jenisSumber.1.label.ms");
    expect(isu.every((i) => i.message === kunciRalatTetapan.jenis)).toBe(true);
  });

  it("an empty list is left empty for the schema to refuse", () => {
    const r = baca({ jenisKunci: [], jenisMs: [], jenisEn: [] });
    expect(jenisDari(r)).toEqual([]);
    expect(skemaTetapanTempah.safeParse(r.calon).success).toBe(false);
  });

  it("reports a label over the limit and too many rows with the limit as a value", () => {
    const panjang = "x".repeat(had.panjangLabelJenisMaks + 1);
    const r = baca({ jenisKunci: ["jenis-a", "jenis-b"], jenisMs: [panjang, "Jenis B"], jenisEn: ["Type A", panjang] });
    expect(r.ralat).toEqual([
      {
        medan: "jenisSumber.0.label.ms",
        kunci: "ralat.tempah.tetapan.jenisLabelPanjang",
        nilai: { had: had.panjangLabelJenisMaks },
      },
      {
        medan: "jenisSumber.1.label.en",
        kunci: "ralat.tempah.tetapan.jenisLabelPanjang",
        nilai: { had: had.panjangLabelJenisMaks },
      },
    ]);

    const banyak = Array.from({ length: had.bilJenisMaks + 1 }, (_, i) => `J${i}`);
    expect(baca({ jenisKunci: [], jenisMs: banyak, jenisEn: banyak }).ralat).toEqual([
      { medan: "jenisSumber", kunci: "ralat.tempah.tetapan.jenisBanyak", nilai: { had: had.bilJenisMaks } },
    ]);
  });

  it("a label exactly at the limit is fine, counted in characters", () => {
    const sempadan = "é".repeat(had.panjangLabelJenisMaks);
    expect(baca({ jenisKunci: ["jenis-a"], jenisMs: [sempadan], jenisEn: ["A"] }).ralat).toEqual([]);
  });
});

describe("slugKunci", () => {
  it.each([
    ["Bilik Darjah", "bilik-darjah"],
    ["  Dewan  Besar!! ", "dewan-besar"],
    ["Café Ré", "cafe-re"],
    ["A_B/C", "a-b-c"],
    ["???", ""],
    ["", ""],
  ])("%j gives %j", (masuk, jangka) => {
    expect(slugKunci(masuk)).toBe(jangka);
  });
});

describe("turunSemuaKunci", () => {
  it("adds a numeric suffix for a repeated label and avoids the keys already used", () => {
    expect(turunSemuaKunci(["Bilik", "Bilik", "bilik"], ["bilik"])).toEqual(["bilik-2", "bilik-3", "bilik-4"]);
  });
});

describe("bacaBorangSumber", () => {
  const sah = { id: "", namaMs: " Makmal ", namaEn: " Lab ", jenis: "jenis-a", kapasiti: "30" };

  it("trims the names and reads the capacity; an empty id means create", () => {
    expect(bacaBorangSumber(sah)).toEqual({
      ok: true,
      nilai: { id: null, namaMs: "Makmal", namaEn: "Lab", jenis: "jenis-a", kapasiti: 30 },
    });
    expect(bacaBorangSumber({ ...sah, id: " s1 " })).toMatchObject({ ok: true, nilai: { id: "s1" } });
    const { id: _id, ...tanpaId } = sah;
    expect(bacaBorangSumber(tanpaId)).toMatchObject({ ok: true, nilai: { id: null } });
  });

  it.each([undefined, null, "", "   "])("an empty capacity (%j) means none", (kapasiti) => {
    expect(bacaBorangSumber({ ...sah, kapasiti })).toMatchObject({ ok: true, nilai: { kapasiti: null } });
  });

  it.each(["0", "-3", "3.5", "1e2", "12x", "abc", 0, -1, 2.5, true])("refuses capacity %j on the field", (kapasiti) => {
    expect(bacaBorangSumber({ ...sah, kapasiti })).toEqual({
      ok: false,
      ralat: [{ medan: "kapasiti", kunci: "ralat.tempah.sumber.kapasiti" }],
    });
  });

  it("refuses an empty name or type on their fields, all at once", () => {
    expect(bacaBorangSumber({ ...sah, namaEn: "  ", jenis: "" })).toEqual({
      ok: false,
      ralat: [
        { medan: "nama", kunci: "ralat.tempah.sumber.nama" },
        { medan: "jenis", kunci: "ralat.tempah.sumber.jenis" },
      ],
    });
  });

  it("refuses an id that is not text, and a body that is not an object", () => {
    expect(bacaBorangSumber({ ...sah, id: 5 })).toMatchObject({ ok: false, ralat: [{ medan: "umum" }] });
    expect(bacaBorangSumber(null).ok).toBe(false);
  });
});

describe("bacaBorangTogol", () => {
  it.each([
    [true, true],
    ["true", true],
    ["on", true],
    [false, false],
    ["false", false],
    ["0", false],
  ])("reads aktif %j as %j", (aktif, jangka) => {
    expect(bacaBorangTogol({ id: " s1 ", aktif })).toEqual({ ok: true, nilai: { id: "s1", aktif: jangka } });
  });

  it.each([{}, { id: "", aktif: true }, { id: "s1" }, { id: "s1", aktif: "mungkin" }, { id: 3, aktif: true }, null])(
    "refuses %j as not found",
    (badan) => {
      expect(bacaBorangTogol(badan)).toEqual({
        ok: false,
        ralat: [{ medan: "umum", kunci: "ralat.tempah.tidakDijumpai" }],
      });
    },
  );
});

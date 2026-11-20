// The shared settings-form helpers (R3, R12): the body reader, strict numbers, checkbox, trimmed text, row keys, and the
// grouping of field errors. Moved here from Tempah with their tests; no app number or default is asserted.

import { describe, expect, it } from "vitest";
import {
  bacaBarisBerlabel,
  badanDari,
  kotakTanda,
  nomborKetat,
  type PilihanBarisBerlabel,
  paramRalat,
  petaRalat,
  ralatMedan,
  ralatTiadaAkses,
  ralatUnik,
  slugKunci,
  teksPangkas,
  turunSemuaKunci,
} from "./borang";

describe("bacaBarisBerlabel", () => {
  const pilihan = (tambah: Partial<PilihanBarisBerlabel> = {}): PilihanBarisBerlabel => ({
    badan: { kunci: "k", ms: "m", en: "e" },
    medan: "senarai",
    had: { bilMaks: 3, panjangLabelMaks: 5 },
    kunciRalat: { banyak: "r.banyak", labelPanjang: "r.panjang" },
    ...tambah,
  });
  const baca = (badan: Record<string, unknown>, tambah?: Partial<PilihanBarisBerlabel>) =>
    bacaBarisBerlabel(badanDari(badan), pilihan(tambah));

  it("keeps the given keys as they are, even when they differ from the label", () => {
    const { baris, ralat } = baca({ k: ["lama", " b "], m: ["Satu", "Dua"], e: ["One", "Two"] });
    expect(baris).toEqual([
      { kunci: "lama", label: { ms: "Satu", en: "One" } },
      { kunci: "b", label: { ms: "Dua", en: "Two" } },
    ]);
    expect(ralat).toEqual([]);
  });

  it("derives a unique key for a new row from the Malay label, against kept and other new keys", () => {
    const { baris } = baca({ k: ["bilik", "", ""], m: ["x", "Bilik", "Bilik"], e: ["", "", ""] });
    expect(baris.map((b) => b.kunci)).toEqual(["bilik", "bilik-2", "bilik-3"]);
  });

  it("uses the English label when the Malay label gives no slug", () => {
    const { baris } = baca({ k: ["", ""], m: ["", "???"], e: ["Hall", "Lab"] });
    expect(baris.map((b) => b.kunci)).toEqual(["hall", "lab"]);
  });

  it("falls back to jenis-<row number> when neither label gives a slug", () => {
    const { baris } = baca({ k: ["a", "", ""], m: ["x", "", "!!"], e: ["y", "", ""] });
    expect(baris.map((b) => b.kunci)).toEqual(["a", "jenis-2", "jenis-3"]);
  });

  it("takes the longest list as the row count and fills the gaps with empty text", () => {
    const { baris } = baca({ k: [], m: ["Satu"], e: ["One", "Two"] });
    expect(baris).toEqual([
      { kunci: "satu", label: { ms: "Satu", en: "One" } },
      { kunci: "two", label: { ms: "", en: "Two" } },
    ]);
  });

  it("refuses more rows than the limit, once, at the list field with the limit", () => {
    const { ralat } = baca({ k: ["a", "b", "c", "d"], m: ["1", "2", "3", "4"], e: ["1", "2", "3", "4"] });
    expect(ralat).toEqual([{ medan: "senarai", kunci: "r.banyak", nilai: { had: 3 } }]);
  });

  it("accepts exactly the limit", () => {
    expect(baca({ k: ["a", "b", "c"], m: ["1", "2", "3"], e: ["1", "2", "3"] }).ralat).toEqual([]);
  });

  it("refuses a label over the length limit per language, counting characters", () => {
    const { ralat } = baca({ k: ["a", "b"], m: ["123456", "12345"], e: ["ok", "😀😀😀😀😀😀"] });
    expect(ralat).toEqual([
      { medan: "senarai.0.label.ms", kunci: "r.panjang", nilai: { had: 5 } },
      { medan: "senarai.1.label.en", kunci: "r.panjang", nilai: { had: 5 } },
    ]);
  });

  it("puts the count error first, then each row's Malay before its English label", () => {
    const { ralat } = baca({
      k: ["a", "b", "c", "d"],
      m: ["123456", "1", "2", "3"],
      e: ["123456", "1", "2", "123456"],
    });
    expect(ralat.map((r) => r.medan)).toEqual([
      "senarai",
      "senarai.0.label.ms",
      "senarai.0.label.en",
      "senarai.3.label.en",
    ]);
  });

  it("leaves an empty label alone when no empty-label key is given", () => {
    expect(baca({ k: ["a"], m: [""], e: [""] }).ralat).toEqual([]);
  });

  it("reports an empty label, without values, only when the key is given, and not as too long", () => {
    const { ralat } = baca(
      { k: ["a", "b"], m: ["", "123456"], e: ["x", ""] },
      { kunciRalat: { banyak: "r.banyak", labelPanjang: "r.panjang", labelKosong: "r.kosong" } },
    );
    expect(ralat).toEqual([
      { medan: "senarai.0.label.ms", kunci: "r.kosong" },
      { medan: "senarai.1.label.ms", kunci: "r.panjang", nilai: { had: 5 } },
      { medan: "senarai.1.label.en", kunci: "r.kosong" },
    ]);
  });

  it("reads a FormData body and trims the values", () => {
    const badan = new FormData();
    badan.append("k", "");
    badan.append("m", "  Dewan ");
    badan.append("e", " Hall ");
    const { baris } = bacaBarisBerlabel(badanDari(badan), pilihan());
    expect(baris).toEqual([{ kunci: "dewan", label: { ms: "Dewan", en: "Hall" } }]);
  });

  it("reads an empty body as no rows and no errors", () => {
    expect(baca({})).toEqual({ baris: [], ralat: [] });
  });
});

describe("ralatUnik", () => {
  it("keeps the first of the same field, key and values, in order", () => {
    const a = { medan: "f", kunci: "k" };
    const b = { medan: "f", kunci: "k", nilai: { had: 3 } };
    expect(ralatUnik([a, b, { ...a }, { ...b, nilai: { had: 3 } }, { ...b, nilai: { had: 4 } }])).toEqual([
      a,
      b,
      { ...b, nilai: { had: 4 } },
    ]);
  });

  it("tells fields and keys apart and accepts an empty list", () => {
    const lagi = [
      { medan: "f", kunci: "k" },
      { medan: "g", kunci: "k" },
      { medan: "f", kunci: "l" },
    ];
    expect(ralatUnik(lagi)).toEqual(lagi);
    expect(ralatUnik([])).toEqual([]);
  });
});

describe("ralatTiadaAkses", () => {
  it("is one whole-form error with the shared key and no values", () => {
    expect(ralatTiadaAkses()).toEqual({ ok: false, ralat: [{ medan: "umum", kunci: "ralat.tiadaAkses" }] });
  });

  it("returns a fresh object each time", () => {
    expect(ralatTiadaAkses()).not.toBe(ralatTiadaAkses());
  });
});

describe("badanDari", () => {
  it("reads one field and a repeated field from a plain object", () => {
    const badan = badanDari({ a: "x", b: ["1", "2"], c: "3" });
    expect(badan.satu("a")).toBe("x");
    expect(badan.satu("tiada")).toBeUndefined();
    expect(badan.banyak("b")).toEqual(["1", "2"]);
    expect(badan.banyak("c")).toEqual(["3"]);
    expect(badan.banyak("tiada")).toEqual([]);
  });

  it("reads a FormData the same way", () => {
    const mentah = new FormData();
    mentah.set("a", "x");
    mentah.append("b", "1");
    mentah.append("b", "2");
    const badan = badanDari(mentah);
    expect(badan.satu("a")).toBe("x");
    expect(badan.satu("tiada")).toBeUndefined();
    expect(badan.banyak("b")).toEqual(["1", "2"]);
    expect(badan.banyak("tiada")).toEqual([]);
  });

  it.each([null, undefined, "x", 3, []])("reads %j as an empty body", (mentah) => {
    const badan = badanDari(mentah);
    expect(badan.satu("a")).toBeUndefined();
    expect(badan.banyak("a")).toEqual([]);
  });
});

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

describe("kotakTanda and teksPangkas", () => {
  it("a checkbox is ticked by true, on, true-text and 1; anything else or absent is not", () => {
    for (const nilai of [true, "on", "true", "1"]) expect(kotakTanda(nilai)).toBe(true);
    for (const nilai of [false, "", "off", "0", undefined, null, "ya"]) expect(kotakTanda(nilai)).toBe(false);
  });

  it("trims text and reads anything else as empty", () => {
    expect(teksPangkas("  a b  ")).toBe("a b");
    for (const nilai of [undefined, null, 5, true, ["a"]]) expect(teksPangkas(nilai)).toBe("");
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

  it("falls back to jenis-<n> from the row number when the label has no letters", () => {
    expect(turunSemuaKunci(["???", "!!"], [], [4, 7])).toEqual(["jenis-4", "jenis-7"]);
    expect(turunSemuaKunci(["???"])).toEqual(["jenis-1"]);
  });
});

describe("petaRalat and ralatMedan", () => {
  const ralat = [
    { medan: "hariKeHadapan", kunci: "k1" },
    { medan: "jenisSumber", kunci: "k2" },
    { medan: "jenisSumber.0.label.ms", kunci: "k3" },
    { medan: "jenisSumber", kunci: "k4" },
  ];

  it("groups by exact field path, in order", () => {
    const peta = petaRalat(ralat);
    expect(ralatMedan(peta, "jenisSumber").map((r) => r.kunci)).toEqual(["k2", "k4"]);
    expect(ralatMedan(peta, "jenisSumber.0.label.ms").map((r) => r.kunci)).toEqual(["k3"]);
  });

  it("a field path does not pick up the errors of the fields under it, or of a longer index", () => {
    const peta = petaRalat([...ralat, { medan: "jenisSumber.10.label.ms", kunci: "k5" }]);
    expect(ralatMedan(peta, "jenisSumber.1.label.ms")).toEqual([]);
    expect(ralatMedan(peta, "tiada")).toEqual([]);
  });
});

describe("paramRalat", () => {
  const nilai = { kunci: "jenis-a", labelMs: "Jenis A", labelEn: "Type A" };

  it("fills {label} in the language of the screen", () => {
    expect(paramRalat("ms", nilai).label).toBe("Jenis A");
    expect(paramRalat("en", nilai).label).toBe("Type A");
  });

  it("passes other values through and adds no label when the service gave none", () => {
    expect(paramRalat("en", { had: 3 })).toEqual({ had: 3 });
    expect(paramRalat("ms")).toEqual({});
  });
});

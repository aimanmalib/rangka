// Message files of Hadir (R1, R14): BM and EN have the same keys and the same ICU arguments, every key the code uses
// exists, and every key of the design's "Error keys" line is present. No wording is asserted.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Pokok = { [kunci: string]: string | Pokok };

const baca = (nama: string): Pokok =>
  JSON.parse(readFileSync(new URL(`../mesej/${nama}.json`, import.meta.url), "utf8"));

function ratakan(pokok: Pokok, awalan = ""): Map<string, unknown> {
  const hasil = new Map<string, unknown>();
  for (const [k, v] of Object.entries(pokok)) {
    const nama = awalan === "" ? k : `${awalan}.${k}`;
    if (typeof v === "object" && v !== null) {
      for (const [k2, v2] of ratakan(v, nama)) hasil.set(k2, v2);
    } else hasil.set(nama, v);
  }
  return hasil;
}

const ms = ratakan(baca("ms"));
const en = ratakan(baca("en"));

/** Names of the ICU arguments of a message, including those inside plural and select branches (`{n, plural, one {# x}}`). */
function argumen(mesej: string): string[] {
  const nama = new Set<string>();
  for (const m of mesej.matchAll(/\{\s*([A-Za-z_]\w*)\s*(?=[,}])/g)) nama.add(m[1] as string);
  return [...nama].sort();
}

/** The "Error keys" line of the design (spec, not owner data). */
const kunciRalatReka = [
  "tidakDijumpai",
  "sesiDitutup",
  "belumMula",
  "kodSalah",
  "terkunci",
  "sibuk",
  "tidakBolehUbah",
  "sesi.tajuk",
  "sesi.jenis",
  "sesi.panjang",
  "sesi.jangkaan",
  "manual.bukanAhli",
  "manual.sudahLepas",
  "manual.tidakWujud",
  "tetapan.umum",
  "tetapan.panjangKod",
  "tetapan.saatPutaran",
  "tetapan.grace",
  "tetapan.hadSalah",
  "tetapan.saatKunci",
  "tetapan.lewatMinit",
  "tetapan.panjangSesi",
  "tetapan.jenis",
  "tetapan.jenisDiguna",
  "tetapan.peranan",
  "tetapan.saatDenyut",
  "tetapan.hariTandaManual",
].map((k) => `ralat.hadir.${k}`);

const kunciStatusReka = [
  "berjaya",
  "sudahHadir",
  "hadir",
  "lewat",
  "dibuka",
  "ditutup",
  "tidakTerkini",
  "menungguKod",
].map((k) => `status.hadir.${k}`);

/** Every `ralat.hadir.*` and `status.hadir.*` string literal in non-test source files under `src`. */
function kunciDalamKod(): Map<string, string> {
  const dasar = new URL("./", import.meta.url);
  const hasil = new Map<string, string>();
  for (const fail of readdirSync(dasar, { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(fail) || /\.test\.tsx?$/.test(fail)) continue;
    const teks = readFileSync(new URL(fail, dasar), "utf8");
    for (const m of teks.matchAll(/["'`]((?:ralat|status)\.hadir\.[A-Za-z0-9.]*[A-Za-z0-9])["'`]/g)) {
      hasil.set(m[1] as string, fail);
    }
  }
  return hasil;
}

describe("mesej Hadir", () => {
  it("ms and en have the same keys and no empty value", () => {
    expect([...ms.keys()].sort()).toEqual([...en.keys()].sort());
    for (const [nama, fail] of [
      ["ms", ms],
      ["en", en],
    ] as const) {
      for (const [k, v] of fail) {
        expect(typeof v, `${nama}: ${k}`).toBe("string");
        expect((v as string).trim(), `${nama}: ${k}`).not.toBe("");
      }
    }
  });

  it("every ralat.hadir.* and status.hadir.* key used in the code exists in both files", () => {
    const guna = kunciDalamKod();
    expect(guna.size).toBeGreaterThan(0);
    for (const [k, fail] of guna) {
      expect(ms.has(k), `ms is missing ${k} (used in ${fail})`).toBe(true);
      expect(en.has(k), `en is missing ${k} (used in ${fail})`).toBe(true);
    }
  });

  it("every key of the design is present in both files", () => {
    for (const k of [...kunciRalatReka, ...kunciStatusReka]) {
      expect(ms.has(k), `ms is missing ${k}`).toBe(true);
      expect(en.has(k), `en is missing ${k}`).toBe(true);
    }
  });

  it("each key has the same ICU arguments in ms and en", () => {
    for (const [k, v] of ms) {
      expect(argumen(en.get(k) as string), k).toEqual(argumen(v as string));
    }
  });

  it("the R7/R8 refusal messages differ from each other in each locale (R14)", () => {
    const kunci = [
      ...["tidakDijumpai", "sesiDitutup", "belumMula", "kodSalah", "terkunci", "sibuk"].map((k) => `ralat.hadir.${k}`),
      "status.hadir.sudahHadir",
    ];
    for (const [nama, fail] of [
      ["ms", ms],
      ["en", en],
    ] as const) {
      const nilai = kunci.map((k) => fail.get(k) as string);
      expect(new Set(nilai).size, `${nama}: two refusal keys share one text`).toBe(kunci.length);
    }
  });

  it("the lockout message carries saat and the already-marked message carries pada", () => {
    for (const fail of [ms, en]) {
      expect(argumen(fail.get("ralat.hadir.terkunci") as string)).toContain("saat");
      expect(argumen(fail.get("status.hadir.sudahHadir") as string)).toContain("pada");
    }
  });
});

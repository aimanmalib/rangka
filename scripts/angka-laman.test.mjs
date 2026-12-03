/**
 * angka-laman.test.mjs — tests of the laman numbers script (J2-1).
 * `pilihAngka` runs on a fixture, never on live values. The freshness test compares the committed file
 * with a fresh count; when it fails, run `node scripts/angka-laman.mjs`.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { kumpulAngka } from "./angka.mjs";
import { LALUAN_ANGKA_LAMAN, pilihAngka } from "./angka-laman.mjs";
import { kumpulBahagian } from "./bahagian-kiro.mjs";
import { akarRepo, siri } from "./xray-bersama.mjs";

const fixture = {
  aplikasi: ["a", "b"],
  kiro: {
    ejen: 3,
    hookEjen: 4,
    hooks: 5,
    kredit: { abaikan: [], baris: 9, jumlah: 12.5 },
    mcpAlat: 7,
    sesiLog: 11,
    steering: 13,
  },
  spec: { satu: { keperluan: 1 }, dua: { keperluan: 2 }, tiga: { keperluan: 0 } },
  ujian: { fail: 99 },
};
const bahagianFixture = { hook: { logGagal: ["x"], logPostToolUse: 6 }, sesi: { log: 11 } };

describe("pilihAngka", () => {
  it("picks the eight numbers of the page and leaves the IDE hook files out", () => {
    const hasil = pilihAngka(fixture, bahagianFixture);
    expect(hasil).toEqual({
      ejen: 3,
      hookEjen: 4,
      kredit: 12.5,
      logHook: 6,
      mcpAlat: 7,
      sesiLog: 11,
      spec: 3,
      steering: 13,
    });
    expect(hasil).not.toHaveProperty("hooks");
  });

  it("gives the same text for the same input, keys sorted", () => {
    const teks = siri(pilihAngka(fixture, bahagianFixture));
    expect(teks).toBe(siri(pilihAngka(structuredClone(fixture), structuredClone(bahagianFixture))));
    expect(Object.keys(JSON.parse(teks))).toEqual(Object.keys(JSON.parse(teks)).sort());
    expect(teks.endsWith("}\n")).toBe(true);
  });

  it("does not use the numbers it ignores", () => {
    expect(Object.keys(pilihAngka(fixture, bahagianFixture))).not.toContain("ujian");
  });
});

describe("apps/laman/src/lib/angka.json", () => {
  it("equals pilihAngka(kumpulAngka(akarRepo()), kumpulBahagian(akarRepo()))", () => {
    const akar = akarRepo();
    const sedia = readFileSync(join(akar, LALUAN_ANGKA_LAMAN), "utf8");
    expect(sedia).toBe(siri(pilihAngka(kumpulAngka(akar), kumpulBahagian(akar))));
  });
});

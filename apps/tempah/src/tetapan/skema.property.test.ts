// Property P11. Validates R3 (settings rules).
// For all candidate settings objects, skemaTetapanTempah accepts iff the R3 rules hold, checked against an independent
// predicate written below (no schema code reused). Every failure message is a ralat.tempah.* key that exists in both mesej
// files, and the defaults loaded from konfig.json pass.

import { readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { arbTetapanTempah } from "../ujian/penjana";
import { skemaTetapanTempah, tetapanTempahLalai } from "./skema";

// --- Independent predicate (R3, written from the requirement text) --------------------------------------------------

const HURUF_KUNCI = "abcdefghijklmnopqrstuvwxyz0123456789-";

function bulatPositif(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v > 0 && v <= Number.MAX_SAFE_INTEGER;
}

function kunciSah(v: unknown): boolean {
  return typeof v === "string" && v.length > 0 && [...v].every((c) => HURUF_KUNCI.includes(c));
}

function labelSah(v: unknown): boolean {
  return typeof v === "string" && v.trim() !== "";
}

function jenisSah(senarai: unknown): boolean {
  if (!Array.isArray(senarai) || senarai.length === 0) return false;
  const kunci: unknown[] = [];
  for (const j of senarai as unknown[]) {
    if (typeof j !== "object" || j === null) return false;
    const { kunci: k, label } = j as { kunci?: unknown; label?: unknown };
    if (!kunciSah(k)) return false;
    if (typeof label !== "object" || label === null) return false;
    const { ms, en } = label as { ms?: unknown; en?: unknown };
    if (!labelSah(ms) || !labelSah(en)) return false;
    kunci.push(k);
  }
  return new Set(kunci).size === kunci.length;
}

function sahMenurutR3(c: unknown): boolean {
  if (typeof c !== "object" || c === null || Array.isArray(c)) return false;
  const o = c as Record<string, unknown>;
  const slot = o.panjangSlotMinit;
  const maks = o.panjangMaksMinit;
  const hari = o.hariKeHadapan;
  return (
    bulatPositif(slot) &&
    (60 % slot === 0 || slot % 60 === 0) &&
    bulatPositif(maks) &&
    maks % slot === 0 &&
    typeof hari === "number" &&
    Number.isInteger(hari) &&
    hari >= 0 &&
    hari <= Number.MAX_SAFE_INTEGER &&
    typeof o.perluKelulusan === "boolean" &&
    jenisSah(o.jenisSumber)
  );
}

// --- Generators -----------------------------------------------------------------------------------------------------

const arbAneh = fc.oneof(
  fc.integer({ min: -3, max: 200 }),
  fc.constantFrom(0, 1, 59, 60, 61, 120, 180, -1, 0.5, 2 ** 53, 2 ** 60, Number.NaN, Number.POSITIVE_INFINITY),
  fc.double(),
  fc.constantFrom("30", "", "true", null, undefined, true, false, [], {}),
);

const arbKunciAneh = fc.oneof(
  fc.stringMatching(/^[a-z0-9-]{1,6}$/),
  fc.constantFrom("", "Bilik", "bilik kecil", "a_b", "é", "-", "0"),
  fc.constantFrom(null, 7, undefined),
);
const arbLabelAneh = fc.oneof(
  fc.stringMatching(/^[A-Za-z]{1,6}$/),
  fc.constantFrom("", " ", "\t\n", "  x  ", null, 5, undefined),
);
const arbJenisAneh = fc.oneof(
  fc.record({ kunci: arbKunciAneh, label: fc.record({ ms: arbLabelAneh, en: arbLabelAneh }) }),
  fc.constantFrom(null, "bilik", 3, { kunci: "bilik" }, { kunci: "bilik", label: null }),
);

/** Fields replaced by odd values; absent keys are possible. */
const arbUbahan = fc.record(
  {
    panjangSlotMinit: arbAneh,
    panjangMaksMinit: arbAneh,
    hariKeHadapan: arbAneh,
    perluKelulusan: arbAneh,
    jenisSumber: fc.oneof(fc.array(arbJenisAneh, { maxLength: 4 }), arbAneh),
  },
  { requiredKeys: [] },
);

/** Mostly valid objects with some fields spoiled, so both outcomes are common. */
const arbCalon: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 3, arbitrary: fc.tuple(arbTetapanTempah, arbUbahan).map(([sah, ubah]) => ({ ...sah, ...ubah })) },
  { weight: 2, arbitrary: arbTetapanTempah },
  { weight: 2, arbitrary: arbUbahan },
  { weight: 1, arbitrary: fc.anything() },
);

// --- Tests ----------------------------------------------------------------------------------------------------------

function kunciPesan(fail: string): Set<string> {
  const json = JSON.parse(readFileSync(new URL(`../../mesej/${fail}.json`, import.meta.url), "utf8")) as unknown;
  const kunci = new Set<string>();
  const jalan = (nilai: unknown, awalan: string): void => {
    if (typeof nilai === "object" && nilai !== null) {
      for (const [k, v] of Object.entries(nilai)) jalan(v, awalan === "" ? k : `${awalan}.${k}`);
    } else {
      kunci.add(awalan);
    }
  };
  jalan(json, "");
  return kunci;
}

/** Generous test timeout: the host is loaded and the 5 s default is not enough for 500 runs. */
const masaHad = 60_000;

describe("P11 skemaTetapanTempah", { timeout: masaHad }, () => {
  it("accepts iff the R3 predicate holds", () => {
    fc.assert(
      fc.property(arbCalon, (calon) => {
        expect(skemaTetapanTempah.safeParse(calon).success).toBe(sahMenurutR3(calon));
      }),
      { numRuns: 500 },
    );
  });

  it("accepts every generated valid settings object and returns it unchanged", () => {
    fc.assert(
      fc.property(arbTetapanTempah, (sah) => {
        const hasil = skemaTetapanTempah.safeParse(sah);
        expect(hasil.success).toBe(true);
        expect(hasil.data).toEqual(sah);
      }),
      { numRuns: 200 },
    );
  });

  it("accepts the defaults loaded from konfig.json", () => {
    expect(sahMenurutR3(tetapanTempahLalai)).toBe(true);
    expect(skemaTetapanTempah.safeParse(tetapanTempahLalai).success).toBe(true);
  });

  it("reports only ralat.tempah.* keys that exist in both message files", () => {
    const ms = kunciPesan("ms");
    const en = kunciPesan("en");
    fc.assert(
      fc.property(arbCalon, (calon) => {
        const hasil = skemaTetapanTempah.safeParse(calon);
        if (hasil.success) return;
        expect(hasil.error.issues.length).toBeGreaterThan(0);
        for (const isu of hasil.error.issues) {
          expect(isu.message).toMatch(/^ralat\.tempah\.tetapan\./);
          expect(ms.has(isu.message)).toBe(true);
          expect(en.has(isu.message)).toBe(true);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("ignores unknown keys", () => {
    const hasil = skemaTetapanTempah.safeParse({ ...tetapanTempahLalai, tidakDikenali: 1 });
    expect(hasil.success).toBe(true);
    expect(hasil.data).toEqual(tetapanTempahLalai);
  });
});

// semakInputStatus: untrusted body of a status change (R9). The limit is passed in, not read from the real config.

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { type SasaranStatus, sasaranStatus, semakInputStatus, slugSah } from "./keputusan";

const HAD = 20;
const asas = { id: "t-1", ke: "diluluskan" };

describe("semakInputStatus", () => {
  it("refuses menunggu and any unknown status", () => {
    for (const ke of ["menunggu", "lulus", "", "DILULUSKAN", null, 3, undefined]) {
      expect(semakInputStatus({ ...asas, ke }, HAD)).toEqual({ ok: false, kunci: "ralat.tempah.status.tidakSah" });
    }
  });

  it("refuses a body that is not an object, and an empty, oversized or non-string id", () => {
    for (const mentah of [null, undefined, "x", 4, []]) {
      expect(semakInputStatus(mentah, HAD)).toMatchObject({ ok: false });
    }
    for (const id of ["", "x".repeat(101), 7, null, undefined, {}]) {
      expect(semakInputStatus({ ...asas, id }, HAD)).toEqual({ ok: false, kunci: "ralat.tempah.tidakDijumpai" });
    }
  });

  it("refuses an oversized reason and reports the limit", () => {
    const hasil = semakInputStatus({ id: "t", ke: "ditolak", sebab: "x".repeat(HAD + 1) }, HAD);
    expect(hasil).toEqual({ ok: false, kunci: "ralat.tempah.sebabPanjang", param: { had: HAD } });
    expect(semakInputStatus({ id: "t", ke: "ditolak", sebab: 5 }, HAD)).toMatchObject({ ok: false });
  });

  it("counts characters, not UTF-16 units, and trims before counting", () => {
    expect(semakInputStatus({ id: "t", ke: "ditolak", sebab: "😀".repeat(HAD) }, HAD).ok).toBe(true);
    expect(semakInputStatus({ id: "t", ke: "ditolak", sebab: `  ${"x".repeat(HAD)}  ` }, HAD)).toEqual({
      ok: true,
      nilai: { id: "t", ke: "ditolak", sebab: "x".repeat(HAD) },
    });
  });

  it("keeps a reason only for a rejection; empty means none", () => {
    expect(semakInputStatus({ id: "t", ke: "ditolak", sebab: "   " }, HAD)).toMatchObject({ nilai: { sebab: null } });
    expect(semakInputStatus({ id: "t", ke: "dibatalkan", sebab: "x" }, HAD)).toMatchObject({ nilai: { sebab: null } });
    expect(semakInputStatus({ id: "t", ke: "ditolak" }, HAD)).toMatchObject({ nilai: { sebab: null } });
  });
});

describe("slugSah", () => {
  it("accepts the skeleton slug shape only", () => {
    expect(slugSah("sk-contoh")).toBe(true);
    for (const s of ["ab", "Besar", "a b", "x".repeat(41), 5, null]) expect(slugSah(s)).toBe(false);
  });
});

describe("property: every accepted body is safe to pass on", () => {
  it("has ke among the three targets and a reason within the limit", () => {
    const badan = fc.record(
      {
        id: fc.oneof(fc.string({ maxLength: 120 }), fc.constant(null), fc.integer()),
        ke: fc.oneof(fc.constantFrom("menunggu", ...sasaranStatus), fc.string(), fc.constant(null)),
        sebab: fc.oneof(fc.string({ maxLength: HAD * 3 }), fc.constant(null), fc.integer()),
      },
      { requiredKeys: [] },
    );
    fc.assert(
      fc.property(badan, (mentah) => {
        const hasil = semakInputStatus(mentah, HAD);
        if (!hasil.ok) return true;
        const { id, ke, sebab } = hasil.nilai;
        return (
          (sasaranStatus as readonly SasaranStatus[]).includes(ke) &&
          id.length > 0 &&
          (sebab === null || ([...sebab].length <= HAD && sebab === sebab.trim() && sebab !== ""))
        );
      }),
      { numRuns: 200 },
    );
  });
});

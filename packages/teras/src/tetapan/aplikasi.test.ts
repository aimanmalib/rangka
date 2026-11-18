import { describe, expect, it } from "vitest";
import { z } from "zod";
import { bezaTetapan, gabungDenganLalai, ralatDariIsu } from "./aplikasi";

const skema = z.object({ a: z.number().int().min(1, { error: "ralat.a" }), b: z.array(z.string()) });
const lalai = { a: 5, b: ["x"] };

describe("gabungDenganLalai", () => {
  it("returns a clone of the defaults when nothing usable is stored", () => {
    for (const simpanan of [undefined, null, "teks", 3, [1]]) {
      const hasil = gabungDenganLalai(skema, lalai, simpanan);
      expect(hasil).toEqual(lalai);
      expect(hasil).not.toBe(lalai);
      expect(hasil.b).not.toBe(lalai.b);
    }
  });

  it("lays stored keys over the defaults", () => {
    expect(gabungDenganLalai(skema, lalai, { a: 9 })).toEqual({ a: 9, b: ["x"] });
  });

  it("falls back to the defaults when the merged object is invalid", () => {
    expect(gabungDenganLalai(skema, lalai, { a: 0 })).toEqual(lalai);
  });
});

describe("ralatDariIsu", () => {
  it("joins the path and uses the message as key", () => {
    const hasil = skema.safeParse({ a: 0, b: [] });
    if (hasil.success) throw new Error("expected failure");
    expect(ralatDariIsu(hasil.error.issues)).toEqual([{ medan: "a", kunci: "ralat.a" }]);
  });

  it("names a root issue umum", () => {
    expect(ralatDariIsu([{ path: [], message: "ralat.x" }])).toEqual([{ medan: "umum", kunci: "ralat.x" }]);
  });
});

describe("bezaTetapan", () => {
  it("lists only changed keys with old and new values", () => {
    const hasil = bezaTetapan(lalai, { a: 6, b: ["x"] });
    expect(hasil.kunciDiubah).toEqual(["a"]);
    expect(hasil.butiran).toEqual({ kunciDiubah: ["a"], daripada: { a: 5 }, kepada: { a: 6 } });
  });

  it("compares nested values by content and reports nothing for equal settings", () => {
    expect(bezaTetapan(lalai, { a: 5, b: ["x"] }).kunciDiubah).toEqual([]);
    expect(bezaTetapan(lalai, { a: 5, b: ["x", "y"] }).kunciDiubah).toEqual(["b"]);
  });
});

// Edge cases of the stock rule (spec pinjam-stok R1, R2). The limit `had` is a parameter, so it is a local value here.
import { describe, expect, it } from "vitest";
import { bolehPinjam, type PinjamanStok, stokTersedia } from "./stok";

const T = 1_000_000;
const had = 4;

const keluar = (bilangan: number, extra: Partial<PinjamanStok> = {}): PinjamanStok => ({
  bilangan,
  mulaPada: T - 10,
  ...extra,
});

describe("stokTersedia", () => {
  it("returns kuantiti for an empty list", () => {
    expect(stokTersedia(7, [], T)).toBe(7);
    expect(stokTersedia(0, [], T)).toBe(0);
  });

  it("counts a loan that starts exactly at sekarang as out", () => {
    expect(stokTersedia(5, [keluar(2, { mulaPada: T })], T)).toBe(3);
  });

  it("does not count a loan that starts after sekarang", () => {
    expect(stokTersedia(5, [keluar(2, { mulaPada: T + 1 })], T)).toBe(5);
  });

  it("treats a return at exactly sekarang as back", () => {
    expect(stokTersedia(5, [keluar(2, { dipulangkanPada: T })], T)).toBe(5);
  });

  it("treats a return one ms after sekarang as still out", () => {
    expect(stokTersedia(5, [keluar(2, { dipulangkanPada: T + 1 })], T)).toBe(3);
  });

  it("treats null and absent return instants as not back", () => {
    expect(stokTersedia(5, [keluar(1, { dipulangkanPada: null }), keluar(2)], T)).toBe(2);
  });

  it("never goes below 0 when loans exceed kuantiti", () => {
    expect(stokTersedia(3, [keluar(2), keluar(4)], T)).toBe(0);
  });

  it("gives 0 for an invalid kuantiti", () => {
    for (const k of [-1, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(stokTersedia(k, [], T)).toBe(0);
    }
  });

  it("does not change its arguments", () => {
    const senarai = [keluar(2), keluar(1, { dipulangkanPada: T })];
    const salinan = structuredClone(senarai);
    stokTersedia(5, senarai, T);
    expect(senarai).toEqual(salinan);
  });
});

describe("bolehPinjam", () => {
  it("allows 1, had, and refuses 0 and had + 1 when stock is plentiful", () => {
    expect(bolehPinjam(100, [], 1, T, had)).toBe(true);
    expect(bolehPinjam(100, [], had, T, had)).toBe(true);
    expect(bolehPinjam(100, [], 0, T, had)).toBe(false);
    expect(bolehPinjam(100, [], had + 1, T, had)).toBe(false);
  });

  it("refuses more than the free units even within had", () => {
    expect(bolehPinjam(3, [keluar(2)], 1, T, had)).toBe(true);
    expect(bolehPinjam(3, [keluar(2)], 2, T, had)).toBe(false);
  });

  it("refuses everything when nothing is free", () => {
    expect(bolehPinjam(2, [keluar(2)], 1, T, had)).toBe(false);
  });

  it("refuses a bilangan that is not an integer", () => {
    for (const b of [1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1]) {
      expect(bolehPinjam(100, [], b, T, had)).toBe(false);
    }
  });

  it("refuses when kuantiti is invalid", () => {
    expect(bolehPinjam(2.5, [], 1, T, had)).toBe(false);
    expect(bolehPinjam(-1, [], 1, T, had)).toBe(false);
  });

  it("lets nothing pass when had is below 1 or not a number", () => {
    expect(bolehPinjam(100, [], 1, T, 0)).toBe(false);
    expect(bolehPinjam(100, [], 1, T, Number.NaN)).toBe(false);
  });

  it("allows a unit again once it is back", () => {
    expect(bolehPinjam(1, [keluar(1, { dipulangkanPada: T })], 1, T, had)).toBe(true);
  });
});

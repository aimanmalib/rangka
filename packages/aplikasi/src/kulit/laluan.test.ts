import { describe, expect, it } from "vitest";
import { laluanTanpaLokaliti, paramLokaliti } from "./laluan";

const locales = ["ms", "en"] as const;

describe("laluanTanpaLokaliti", () => {
  it("memulangkan / untuk laluan lokaliti sahaja", () => {
    expect(laluanTanpaLokaliti("/ms", locales)).toBe("/");
    expect(laluanTanpaLokaliti("/en", locales)).toBe("/");
    expect(laluanTanpaLokaliti("/en/", locales)).toBe("/");
  });

  it("membuang awalan lokaliti daripada laluan bersarang", () => {
    expect(laluanTanpaLokaliti("/en/o/x", locales)).toBe("/o/x");
    expect(laluanTanpaLokaliti("/ms/o/x/sesi/1", locales)).toBe("/o/x/sesi/1");
  });

  it("membiarkan laluan akar dan laluan tanpa awalan", () => {
    expect(laluanTanpaLokaliti("/", locales)).toBe("/");
    expect(laluanTanpaLokaliti("", locales)).toBe("/");
    expect(laluanTanpaLokaliti("/o/x", locales)).toBe("/o/x");
  });

  it("tidak membuang segmen pertama yang hanya bermula dengan kod lokaliti", () => {
    expect(laluanTanpaLokaliti("/msx/a", locales)).toBe("/msx/a");
    expect(laluanTanpaLokaliti("/english", locales)).toBe("/english");
    expect(laluanTanpaLokaliti("/o/ms", locales)).toBe("/o/ms");
  });
});

describe("paramLokaliti", () => {
  it("memberi satu entri setiap lokaliti mengikut susunan", () => {
    expect(paramLokaliti(locales)).toEqual([{ locale: "ms" }, { locale: "en" }]);
    expect(paramLokaliti([])).toEqual([]);
  });
});

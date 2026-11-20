import { describe, expect, it } from "vitest";
import { formatJam, pautanCsv } from "./laporanPaparan";

describe("pautanCsv", () => {
  it("builds the locale-prefixed download path with the same query keys as the report", () => {
    expect(pautanCsv("ms", "sk-contoh", "bulan", "2026-11-01")).toBe(
      "/ms/o/sk-contoh/laporan/csv?tempoh=bulan&tarikh=2026-11-01",
    );
    expect(pautanCsv("en", "a b", "minggu", "2026-11-16")).toContain("/en/o/a%20b/laporan/csv?");
  });
});

describe("formatJam", () => {
  it("formats hours with one decimal in the locale", () => {
    expect(formatJam("en", 90)).toBe("1.5");
    expect(formatJam("en", 0)).toBe("0.0");
    expect(formatJam("en", 60)).toBe("1.0");
  });

  it("uses the locale's own decimal separator", () => {
    expect(formatJam("de", 90)).toBe("1,5");
    expect(formatJam("ms", 90)).toMatch(/^1[.,]5$/);
  });
});

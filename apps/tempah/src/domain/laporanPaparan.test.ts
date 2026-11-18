import { describe, expect, it } from "vitest";
import {
  formatJam,
  formatPeratus,
  formatTempoh,
  lebarBar,
  pautanCsv,
  pautanLaporan,
  tarikhLaporanDipilih,
  tempohDipilih,
} from "./laporanPaparan";

describe("tempohDipilih", () => {
  it("takes a known kind, the first of repeated values, and falls back to the default", () => {
    expect(tempohDipilih("bulan", "minggu")).toBe("bulan");
    expect(tempohDipilih("minggu", "bulan")).toBe("minggu");
    expect(tempohDipilih(["bulan", "minggu"], "minggu")).toBe("bulan");
    for (const salah of [undefined, "", "tahun", "BULAN", []]) expect(tempohDipilih(salah, "bulan")).toBe("bulan");
  });
});

describe("tarikhLaporanDipilih", () => {
  const hariIni = "2026-11-18";

  it("takes a real date and falls back to today for anything else", () => {
    expect(tarikhLaporanDipilih("2027-03-05", hariIni, 1)).toBe("2027-03-05");
    expect(tarikhLaporanDipilih(["2027-03-05", "x"], hariIni, 1)).toBe("2027-03-05");
    for (const salah of [undefined, "", "abc", "2026-02-30", "2026-1-1", "1960-01-01", "9999-01-01", []]) {
      expect(tarikhLaporanDipilih(salah, hariIni, 1)).toBe(hariIni);
    }
  });
});

describe("pautanLaporan", () => {
  it("builds an organisation path with both query keys and escapes the slug", () => {
    expect(pautanLaporan("sk-contoh", "bulan", "2026-11-01")).toBe(
      "/o/sk-contoh/laporan?tempoh=bulan&tarikh=2026-11-01",
    );
    expect(pautanLaporan("a b", "minggu", "2026-11-16")).toContain("/o/a%20b/laporan?");
  });
});

describe("pautanCsv", () => {
  it("builds the locale-prefixed download path with the same query keys as the report", () => {
    expect(pautanCsv("ms", "sk-contoh", "bulan", "2026-11-01")).toBe(
      "/ms/o/sk-contoh/laporan/csv?tempoh=bulan&tarikh=2026-11-01",
    );
    expect(pautanCsv("en", "a b", "minggu", "2026-11-16")).toContain("/en/o/a%20b/laporan/csv?");
  });
});

describe("formatTempoh", () => {
  const tempoh = { dari: "2026-11-16", hingga: "2026-11-22" };

  it("shows the range once, with the year, in each locale", () => {
    for (const locale of ["ms", "en"]) {
      const teks = formatTempoh(locale, tempoh);
      expect(teks).toContain("2026");
      expect(teks).toContain("16");
      expect(teks).toContain("22");
      expect(teks.match(/2026/g)).toHaveLength(1);
    }
  });

  it("does not depend on the server's zone and handles a range across years", () => {
    const teks = formatTempoh("en", { dari: "2026-12-28", hingga: "2027-01-03" });
    expect(teks).toContain("2026");
    expect(teks).toContain("2027");
  });
});

describe("number formats", () => {
  it("formats hours and percentages with one decimal in the locale", () => {
    expect(formatJam("en", 90)).toBe("1.5");
    expect(formatJam("en", 0)).toBe("0.0");
    expect(formatJam("en", 60)).toBe("1.0");
    expect(formatPeratus("en", 22.2)).toBe("22.2%");
    expect(formatPeratus("en", 0)).toBe("0.0%");
    expect(formatPeratus("en", 100)).toBe("100.0%");
  });

  it("uses the locale's own decimal separator", () => {
    expect(formatJam("de", 90)).toBe("1,5");
    expect(formatJam("ms", 90)).toMatch(/^1[.,]5$/);
  });
});

describe("lebarBar", () => {
  it("clamps to 0–100 and treats a missing figure as 0", () => {
    expect(lebarBar(null)).toBe(0);
    expect(lebarBar(Number.NaN)).toBe(0);
    expect(lebarBar(-5)).toBe(0);
    expect(lebarBar(42.5)).toBe(42.5);
    expect(lebarBar(180)).toBe(100);
  });
});

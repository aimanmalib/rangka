import { describe, expect, it } from "vitest";
import { tahunBulan, tambahHari, tarikhDiZon, tarikhPendek } from "./tarikh";

// 20:00Z on 2026-11-16 is already 04:00 on 2026-11-17 at UTC+8.
const masa = new Date("2026-11-16T20:00:00Z");

describe("tarikhDiZon", () => {
  it("returns the date in the given zone, not the server's", () => {
    expect(tarikhDiZon(masa, "UTC")).toBe("2026-11-16");
    expect(tarikhDiZon(masa, "Asia/Kuala_Lumpur")).toBe("2026-11-17");
    expect(tarikhDiZon(masa, "America/Los_Angeles")).toBe("2026-11-16");
  });
});

describe("tambahHari", () => {
  it("moves across month and year ends", () => {
    expect(tambahHari("2026-11-30", 1)).toBe("2026-12-01");
    expect(tambahHari("2026-12-31", 1)).toBe("2027-01-01");
    expect(tambahHari("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("returns the same date for 0", () => {
    expect(tambahHari("2026-11-17", 0)).toBe("2026-11-17");
  });
  it("rejects a malformed date", () => {
    expect(() => tambahHari("17/11/2026", 1)).toThrow(RangeError);
  });
});

describe("tahunBulan", () => {
  it("reads year and a 1-based month", () => {
    expect(tahunBulan("2026-11-17")).toEqual({ tahun: 2026, bulan: 11 });
    expect(tahunBulan("2027-01-01")).toEqual({ tahun: 2027, bulan: 1 });
  });
});

describe("tarikhPendek", () => {
  it("formats in the given locale", () => {
    // May is spelled differently in English ("May") and Malay ("Mei").
    expect(tarikhPendek("en", "2026-05-17")).toMatch(/17/);
    expect(tarikhPendek("en", "2026-05-17")).not.toBe(tarikhPendek("ms", "2026-05-17"));
  });
});

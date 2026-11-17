import { describe, expect, it } from "vitest";
import { gridBulan, type HariMula, namaHari, tajukBulan } from "./kalendar";

const hariMinggu = (tarikh: string) => new Date(`${tarikh}T00:00:00Z`).getUTCDay();

function bilHari(tahun: number, bulan: number, hariMula: HariMula): number {
  return gridBulan(tahun, bulan, hariMula)
    .flat()
    .filter((h) => h.dalamBulan).length;
}

const bulanUjian: [number, number][] = [
  [2026, 2],
  [2026, 11],
  [2027, 2],
  [2028, 2],
  [2026, 12],
  [2026, 1],
  [2026, 8],
];

describe("gridBulan", () => {
  it.each(bulanUjian)("%i-%i: whole weeks, 4–6 rows, day 1 in the first row, last day in the last row", (t, b) => {
    for (const hariMula of [0, 1] as const) {
      const grid = gridBulan(t, b, hariMula);
      expect(grid.length).toBeGreaterThanOrEqual(4);
      expect(grid.length).toBeLessThanOrEqual(6);
      for (const baris of grid) expect(baris).toHaveLength(7);

      const bb = String(b).padStart(2, "0");
      const akhir = new Date(Date.UTC(t, b, 0)).getUTCDate();
      expect(grid[0]?.some((h) => h.tarikh === `${t}-${bb}-01` && h.dalamBulan)).toBe(true);
      expect(grid.at(-1)?.some((h) => h.tarikh === `${t}-${bb}-${akhir}` && h.dalamBulan)).toBe(true);
    }
  });

  it("is a continuous run of days, one day apart", () => {
    const hari = gridBulan(2026, 12, 1).flat();
    for (let i = 1; i < hari.length; i++) {
      const sebelum = Date.parse(`${hari[i - 1]?.tarikh}T00:00:00Z`);
      const kini = Date.parse(`${hari[i]?.tarikh}T00:00:00Z`);
      expect(kini - sebelum).toBe(24 * 60 * 60 * 1000);
    }
  });

  it("starts the first row on a Sunday for hariMula 0 and a Monday for hariMula 1", () => {
    for (const [t, b] of bulanUjian) {
      expect(hariMinggu(gridBulan(t, b, 0)[0]?.[0]?.tarikh ?? "")).toBe(0);
      expect(hariMinggu(gridBulan(t, b, 1)[0]?.[0]?.tarikh ?? "")).toBe(1);
    }
  });

  it("Feb 2026 and Nov 2026 start on a Sunday, Feb 2027 on a Monday", () => {
    expect(gridBulan(2026, 2, 0)[0]?.[0]).toEqual({ tarikh: "2026-02-01", dalamBulan: true });
    expect(gridBulan(2026, 11, 0)[0]?.[0]).toEqual({ tarikh: "2026-11-01", dalamBulan: true });
    expect(gridBulan(2027, 2, 1)[0]?.[0]).toEqual({ tarikh: "2027-02-01", dalamBulan: true });
    // With hariMula 1, a month starting on Sunday gets a leading day from the previous month.
    expect(gridBulan(2026, 2, 1)[0]?.[0]).toEqual({ tarikh: "2026-01-26", dalamBulan: false });
  });

  it("a month that starts on the first weekday needs only 4 rows (Feb 2026, Sunday first)", () => {
    expect(gridBulan(2026, 2, 0)).toHaveLength(4);
  });

  it("counts the days of each month, including leap February 2028", () => {
    expect(bilHari(2028, 2, 0)).toBe(29);
    expect(bilHari(2027, 2, 1)).toBe(28);
    expect(bilHari(2026, 11, 1)).toBe(30);
    expect(bilHari(2026, 12, 0)).toBe(31);
  });

  it("marks the neighbour-month days as outside the month", () => {
    const grid = gridBulan(2026, 12, 0).flat();
    for (const h of grid) expect(h.dalamBulan).toBe(h.tarikh.startsWith("2026-12-"));
  });

  it("rejects an invalid month", () => {
    expect(() => gridBulan(2026, 0, 0)).toThrow(RangeError);
    expect(() => gridBulan(2026, 13, 1)).toThrow(RangeError);
  });
});

describe("namaHari", () => {
  it.each(["ms", "en"])("returns 7 distinct short names for %s", (locale) => {
    for (const hariMula of [0, 1] as const) {
      const nama = namaHari(locale, hariMula, "short");
      expect(nama).toHaveLength(7);
      expect(new Set(nama).size).toBe(7);
    }
  });

  it("rotates by hariMula and returns 7 narrow names", () => {
    const ahad = namaHari("en", 0, "short");
    const isnin = namaHari("en", 1, "short");
    expect(isnin[0]).toBe(ahad[1]);
    expect(isnin[6]).toBe(ahad[0]);
    expect(namaHari("en", 1, "narrow")).toHaveLength(7);
  });
});

describe("tajukBulan", () => {
  it("contains the year and differs by month and locale", () => {
    expect(tajukBulan("en", 2026, 11)).toContain("2026");
    expect(tajukBulan("en", 2026, 11)).not.toBe(tajukBulan("en", 2026, 12));
    expect(tajukBulan("ms", 2026, 3)).not.toBe(tajukBulan("en", 2026, 3));
  });
});

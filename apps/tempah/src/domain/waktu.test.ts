import { describe, expect, it } from "vitest";
import {
  bacaanTempatan,
  hariMingguTarikh,
  julatTanpaUbahJam,
  minitDariJam,
  ofsetZon,
  tarikhSah,
  tempatanKeUtc,
} from "./waktu";

const JAM = 3_600_000;
const MINIT = 60_000;

describe("tempatanKeUtc", () => {
  it("converts in a zone without DST", () => {
    expect(tempatanKeUtc("2030-06-15", 10 * 60, "Asia/Kuala_Lumpur")).toBe(Date.UTC(2030, 5, 15, 2, 0));
    expect(tempatanKeUtc("2030-06-15", 0, "UTC")).toBe(Date.UTC(2030, 5, 15));
  });

  it("can reach the previous UTC day for a zone east of UTC", () => {
    expect(tempatanKeUtc("2030-06-15", 30, "Asia/Kuala_Lumpur")).toBe(Date.UTC(2030, 5, 14, 16, 30));
  });

  describe("spring-forward gap", () => {
    it("returns null for a time that does not exist (New York, 2030-03-10, 02:00–02:59)", () => {
      expect(tempatanKeUtc("2030-03-10", 2 * 60, "America/New_York")).toBeNull();
      expect(tempatanKeUtc("2030-03-10", 2 * 60 + 30, "America/New_York")).toBeNull();
      expect(tempatanKeUtc("2030-03-10", 2 * 60 + 59, "America/New_York")).toBeNull();
    });

    it("converts the minutes either side of the gap", () => {
      expect(tempatanKeUtc("2030-03-10", 60 + 59, "America/New_York")).toBe(Date.UTC(2030, 2, 10, 6, 59)); // EST, -5
      expect(tempatanKeUtc("2030-03-10", 3 * 60, "America/New_York")).toBe(Date.UTC(2030, 2, 10, 7, 0)); // EDT, -4
    });

    it("returns null in the London gap (2030-03-31, 01:00–01:59)", () => {
      expect(tempatanKeUtc("2030-03-31", 60, "Europe/London")).toBeNull();
      expect(tempatanKeUtc("2030-03-31", 2 * 60, "Europe/London")).toBe(Date.UTC(2030, 2, 31, 1, 0));
    });
  });

  describe("repeated autumn hour", () => {
    it("returns the earlier instant for a repeated time (New York, 2030-11-03, 01:30)", () => {
      const instan = tempatanKeUtc("2030-11-03", 60 + 30, "America/New_York");
      expect(instan).toBe(Date.UTC(2030, 10, 3, 5, 30)); // EDT, -4: the first 01:30
      // The second 01:30 (EST, one hour later) reads the same locally but is a different instant.
      expect(bacaanTempatan("America/New_York", Date.UTC(2030, 10, 3, 6, 30))).toEqual({
        tarikh: "2030-11-03",
        minitHari: 90,
      });
    });

    it("returns the earlier instant in London (2030-10-27, 01:30)", () => {
      expect(tempatanKeUtc("2030-10-27", 90, "Europe/London")).toBe(Date.UTC(2030, 9, 27, 0, 30)); // BST, +1
    });
  });

  describe("Australia/Lord_Howe (30-minute DST shift)", () => {
    const zon = "Australia/Lord_Howe";

    it("has +10:30 in winter and +11:00 in summer", () => {
      expect(ofsetZon(zon, Date.UTC(2030, 6, 1))).toBe(10 * JAM + 30 * MINIT);
      expect(ofsetZon(zon, Date.UTC(2030, 0, 1))).toBe(11 * JAM);
    });

    it("skips 02:00–02:29 on 2030-10-06 and resumes at 02:30", () => {
      expect(tempatanKeUtc("2030-10-06", 60 + 59, zon)).toBe(Date.UTC(2030, 9, 5, 15, 29)); // +10:30
      expect(tempatanKeUtc("2030-10-06", 2 * 60, zon)).toBeNull();
      expect(tempatanKeUtc("2030-10-06", 2 * 60 + 29, zon)).toBeNull();
      expect(tempatanKeUtc("2030-10-06", 2 * 60 + 30, zon)).toBe(Date.UTC(2030, 9, 5, 15, 30)); // +11:00
    });

    it("repeats 01:30–01:59 on 2030-04-07 and picks the earlier instant", () => {
      expect(tempatanKeUtc("2030-04-07", 60 + 45, zon)).toBe(Date.UTC(2030, 3, 6, 14, 45)); // +11:00, first pass
      expect(bacaanTempatan(zon, Date.UTC(2030, 3, 6, 15, 15))).toEqual({ tarikh: "2030-04-07", minitHari: 105 });
    });
  });

  it("rejects a malformed date or a fractional minute", () => {
    expect(() => tempatanKeUtc("2030-02-31", 0, "UTC")).toThrow(RangeError);
    expect(() => tempatanKeUtc("30-02-01", 0, "UTC")).toThrow(RangeError);
    expect(() => tempatanKeUtc("2030-02-01", 0.5, "UTC")).toThrow(RangeError);
  });
});

describe("julatTanpaUbahJam", () => {
  const tanpa = (tarikh: string, m1: number, m2: number, zon: string): boolean => {
    const mula = tempatanKeUtc(tarikh, m1, zon);
    const tamat = tempatanKeUtc(tarikh, m2, zon);
    if (mula === null || tamat === null) throw new Error("test range must use existing local times");
    return julatTanpaUbahJam(mula, tamat, m1, m2);
  };
  const ny = "America/New_York";

  it("is false for a range across the spring-forward gap", () => {
    expect(tanpa("2030-03-10", 90, 180, ny)).toBe(false);
  });

  it("is true for ranges on either side of the spring-forward gap", () => {
    expect(tanpa("2030-03-10", 30, 90, ny)).toBe(true);
    expect(tanpa("2030-03-10", 180, 240, ny)).toBe(true);
  });

  it("is false for a range across the repeated autumn hour", () => {
    expect(tanpa("2030-11-03", 30, 120, ny)).toBe(false);
  });

  it("is true after the repeated autumn hour", () => {
    expect(tanpa("2030-11-03", 120, 180, ny)).toBe(true);
  });

  it("is always true in a zone without clock changes", () => {
    for (const tarikh of ["2030-03-10", "2030-11-03", "2030-06-15"]) {
      expect(tanpa(tarikh, 0, 1439, "Asia/Kuala_Lumpur")).toBe(true);
    }
  });
});

describe("bacaanTempatan", () => {
  it("reads the local date and minute, not the UTC ones", () => {
    expect(bacaanTempatan("Asia/Kuala_Lumpur", Date.UTC(2030, 5, 14, 16, 30))).toEqual({
      tarikh: "2030-06-15",
      minitHari: 30,
    });
  });

  it("reads midnight as minute 0 of the new day (not 24:00)", () => {
    expect(bacaanTempatan("UTC", Date.UTC(2030, 5, 15))).toEqual({ tarikh: "2030-06-15", minitHari: 0 });
  });
});

describe("tarikhSah, hariMingguTarikh, minitDariJam", () => {
  it("accepts only real calendar dates", () => {
    expect(tarikhSah("2032-02-29")).toBe(true);
    expect(tarikhSah("2030-02-29")).toBe(false);
    expect(tarikhSah("2030-13-01")).toBe(false);
    expect(tarikhSah("2030-1-01")).toBe(false);
    expect(tarikhSah("")).toBe(false);
  });

  it("maps the calendar date to the teras weekday keys (Monday first)", () => {
    expect(hariMingguTarikh("2030-03-11")).toBe("isn");
    expect(hariMingguTarikh("2030-03-13")).toBe("rab");
    expect(hariMingguTarikh("2030-03-16")).toBe("sab");
    expect(hariMingguTarikh("2030-03-10")).toBe("aha");
  });

  it("converts HH:MM to minutes", () => {
    expect(minitDariJam("00:00")).toBe(0);
    expect(minitDariJam("08:30")).toBe(510);
    expect(minitDariJam("23:59")).toBe(1439);
  });
});

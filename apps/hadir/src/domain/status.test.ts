import { describe, expect, it } from "vitest";
import { statusKehadiran } from "./status";

const mula = 1_700_000_000_000;
const lewatMinit = 10;
const ambang = mula + lewatMinit * 60_000;

describe("statusKehadiran", () => {
  it("is hadir at mula and before the threshold", () => {
    expect(statusKehadiran(mula, mula, lewatMinit)).toBe("hadir");
    expect(statusKehadiran(mula, ambang - 1, lewatMinit)).toBe("hadir");
  });

  it("is hadir exactly at the threshold and lewat 1 ms later", () => {
    expect(statusKehadiran(mula, ambang, lewatMinit)).toBe("hadir");
    expect(statusKehadiran(mula, ambang + 1, lewatMinit)).toBe("lewat");
  });

  it("with a threshold of 0 only the instant of mula is hadir", () => {
    expect(statusKehadiran(mula, mula, 0)).toBe("hadir");
    expect(statusKehadiran(mula, mula + 1, 0)).toBe("lewat");
  });
});

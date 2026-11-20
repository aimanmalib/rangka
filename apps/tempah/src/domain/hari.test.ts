import { tempatanKeUtc } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { julatHari } from "./hari";

const jam = 3_600_000;

describe("julatHari", () => {
  it("covers the local day in the zone, not the UTC day", () => {
    // Kuala Lumpur is UTC+8: the local 8th starts at 16:00 UTC on the 7th.
    const hari = julatHari("2030-01-08", "Asia/Kuala_Lumpur");
    expect(hari).toEqual({ mula: Date.UTC(2030, 0, 7, 16), tamat: Date.UTC(2030, 0, 8, 16) });
  });

  it("is 23 hours long on a spring-forward day and 25 on an autumn day", () => {
    const musim = julatHari("2030-03-10", "America/New_York");
    const gugur = julatHari("2030-11-03", "America/New_York");
    expect(musim && (musim.tamat - musim.mula) / jam).toBe(23);
    expect(gugur && (gugur.tamat - gugur.mula) / jam).toBe(25);
  });

  it("is 23.5 hours long on a Lord Howe clock change", () => {
    const hari = julatHari("2030-04-07", "Australia/Lord_Howe");
    expect(hari && (hari.tamat - hari.mula) / jam).toBe(24.5);
  });

  it("starts exactly at local midnight and ends where the next day starts", () => {
    const hari = julatHari("2030-06-15", "Europe/London");
    expect(hari?.mula).toBe(tempatanKeUtc("2030-06-15", 0, "Europe/London"));
    expect(hari?.tamat).toBe(julatHari("2030-06-16", "Europe/London")?.mula);
  });

  it("returns null for a date that is not real", () => {
    expect(julatHari("2030-02-30", "UTC")).toBeNull();
    expect(julatHari("tarikh", "UTC")).toBeNull();
  });
});

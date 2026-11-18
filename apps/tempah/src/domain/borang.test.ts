// Shape check of a booking request from the browser (R6): bad input is refused with a translated key before any service runs.
// The title limit is a parameter here; no config value is asserted.

import { panjangAksara } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { semakInputTempahan } from "./borang";

const HAD = 20;
const sah = { sumberId: "s1", tarikh: "2030-01-07", mulaSlot: 600, tamatSlot: 660, tajuk: "Kelas" };

describe("semakInputTempahan", () => {
  it("accepts a well-formed request and trims the title", () => {
    expect(semakInputTempahan({ ...sah, tajuk: "  Kelas  " }, HAD)).toEqual({ ok: true, nilai: sah });
  });

  it("turns a missing, blank or null title into null", () => {
    for (const tajuk of [undefined, null, "", "   "]) {
      const hasil = semakInputTempahan({ ...sah, tajuk }, HAD);
      expect(hasil).toMatchObject({ ok: true, nilai: { tajuk: null } });
    }
  });

  it("refuses a body that is not an object", () => {
    for (const mentah of [null, undefined, "x", 5, true]) {
      expect(semakInputTempahan(mentah, HAD)).toMatchObject({ ok: false, kunci: "ralat.tempah.tidakDijumpai" });
    }
  });

  it("refuses a missing, empty, non-text or oversized sumber id", () => {
    for (const sumberId of [undefined, "", 7, {}, "x".repeat(101)]) {
      expect(semakInputTempahan({ ...sah, sumberId }, HAD)).toMatchObject({
        ok: false,
        kunci: "ralat.tempah.tidakDijumpai",
      });
    }
  });

  it("refuses a date that is not a real calendar date", () => {
    for (const tarikh of [undefined, 20300107, "", "2030-02-31", "07-01-2030", "2030-1-7", "2030-01-07T00:00"]) {
      expect(semakInputTempahan({ ...sah, tarikh }, HAD)).toMatchObject({
        ok: false,
        kunci: "ralat.tempah.tarikhTidakSah",
      });
    }
  });

  it("refuses slot minutes that are not whole numbers in 0 … 1440", () => {
    for (const nilai of [undefined, "600", 600.5, Number.NaN, Number.POSITIVE_INFINITY, -1, 1441, null]) {
      expect(semakInputTempahan({ ...sah, mulaSlot: nilai }, HAD)).toMatchObject({
        ok: false,
        kunci: "ralat.tempah.masaTidakSah",
      });
      expect(semakInputTempahan({ ...sah, tamatSlot: nilai }, HAD)).toMatchObject({
        ok: false,
        kunci: "ralat.tempah.masaTidakSah",
      });
    }
  });

  it("refuses a title that is not text or is longer than the limit, and names the limit", () => {
    expect(semakInputTempahan({ ...sah, tajuk: "x".repeat(HAD + 1) }, HAD)).toEqual({
      ok: false,
      kunci: "ralat.tempah.tajukPanjang",
      param: { had: HAD },
    });
    expect(semakInputTempahan({ ...sah, tajuk: 5 }, HAD)).toMatchObject({
      ok: false,
      kunci: "ralat.tempah.tajukPanjang",
    });
    expect(semakInputTempahan({ ...sah, tajuk: "x".repeat(HAD) }, HAD).ok).toBe(true);
  });

  it("counts characters, not UTF-16 units", () => {
    const tajuk = "😀".repeat(HAD);
    expect(tajuk.length).toBe(HAD * 2);
    expect(panjangAksara(tajuk)).toBe(HAD);
    expect(semakInputTempahan({ ...sah, tajuk }, HAD).ok).toBe(true);
  });

  it("property: the limit applies to the trimmed length of any string", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 60 }), fc.integer({ min: 1, max: 40 }), (tajuk, had) => {
        const hasil = semakInputTempahan({ ...sah, tajuk }, had);
        return hasil.ok === panjangAksara(tajuk.trim()) <= had;
      }),
      { numRuns: 200 },
    );
  });
});

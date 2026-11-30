// Unit tests of the open-day helpers and the demo shift (J1-2 C). Validates demo R2 for Tempah.
// 2030-01-07 is a Monday. The week is built from `hariMingguTarikh`, so no weekday key is typed here.

import { hariMingguTarikh, tambahHari } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import {
  anjakanDariAsal,
  anjakanHariBuka,
  hariBuka,
  hariBukaPertama,
  selisihHari,
  type WaktuOperasiHari,
} from "./hariBuka";

const SENIN = "2030-01-07";

/** `terbuka[i]` says whether the i-th day after Monday is open. */
function minggu(terbuka: readonly boolean[]): WaktuOperasiHari {
  const hasil: Record<string, unknown> = {};
  for (const [i, buka] of terbuka.entries()) {
    hasil[hariMingguTarikh(tambahHari(SENIN, i))] = buka ? { buka: "08:00", tutup: "17:00" } : null;
  }
  return hasil;
}
const isnJum = minggu([true, true, true, true, true, false, false]);
const tutupSemua = minggu([false, false, false, false, false, false, false]);

describe("hariBukaPertama", () => {
  it("returns the date itself when it is open", () => {
    expect(hariBukaPertama(SENIN, isnJum)).toBe(SENIN);
  });
  it("skips a closed weekend to the next open date", () => {
    expect(hariBukaPertama(tambahHari(SENIN, 5), isnJum)).toBe(tambahHari(SENIN, 7));
    expect(hariBukaPertama(tambahHari(SENIN, 6), isnJum)).toBe(tambahHari(SENIN, 7));
  });
  it("returns null when no weekday is open, or none within `had`", () => {
    expect(hariBukaPertama(SENIN, tutupSemua)).toBeNull();
    expect(hariBukaPertama(tambahHari(SENIN, 5), isnJum, 1)).toBeNull();
    expect(hariBukaPertama(tambahHari(SENIN, 5), isnJum, 2)).toBe(tambahHari(SENIN, 7));
  });
  it("hariBuka agrees with it", () => {
    expect(hariBuka(SENIN, isnJum)).toBe(true);
    expect(hariBuka(tambahHari(SENIN, 6), isnJum)).toBe(false);
  });
});

describe("selisihHari", () => {
  it("counts calendar days both ways, across a month end", () => {
    expect(selisihHari("2030-01-31", "2030-02-02")).toBe(2);
    expect(selisihHari("2030-02-02", "2030-01-31")).toBe(-2);
    expect(selisihHari(SENIN, SENIN)).toBe(0);
  });
});

describe("anjakanDariAsal", () => {
  const selasa = tambahHari(SENIN, 1);
  it("anchors on the given date: the first open date on or after the clone date minus the anchor", () => {
    const rabu = tambahHari(SENIN, 2);
    const khamis = tambahHari(SENIN, 3);
    expect(anjakanDariAsal(rabu, khamis, isnJum)).toBe(1);
    expect(anjakanDariAsal(SENIN, tambahHari(SENIN, 5), isnJum)).toBe(7);
    expect(anjakanDariAsal(selasa, selasa, isnJum)).toBe(0);
  });
  it("is null when the organisation has no open weekday", () => {
    expect(anjakanDariAsal(SENIN, selasa, tutupSemua)).toBeNull();
  });
});

describe("anjakanHariBuka", () => {
  const jumaat = tambahHari(SENIN, 4);
  const sabtu = tambahHari(SENIN, 5);
  const selasa = tambahHari(SENIN, 1);
  it("clone on a Saturday, template seeded on a Friday: day 0 lands on the Monday", () => {
    const hari = anjakanHariBuka(jumaat, sabtu, isnJum);
    expect(hari).toBe(selisihHari(jumaat, tambahHari(SENIN, 7)));
    expect(tambahHari(jumaat, hari ?? 0)).toBe(tambahHari(SENIN, 7));
    expect(hariBuka(tambahHari(jumaat, hari ?? 0), isnJum)).toBe(true);
  });
  it("clone on a Tuesday, template seeded on a Saturday: day 0 (the Monday after) lands on the Tuesday", () => {
    const hari = anjakanHariBuka(sabtu, tambahHari(selasa, 7), isnJum);
    const awalAsal = hariBukaPertama(sabtu, isnJum);
    expect(awalAsal).toBe(tambahHari(SENIN, 7));
    expect(tambahHari(awalAsal ?? "", hari ?? 0)).toBe(tambahHari(selasa, 7));
  });
  it("clone on an open day equal to the seed day: shift 0", () => {
    expect(anjakanHariBuka(selasa, selasa, isnJum)).toBe(0);
  });
  it("a clone on a closed day equals a clone on the next open day", () => {
    expect(anjakanHariBuka(jumaat, sabtu, isnJum)).toBe(anjakanHariBuka(jumaat, tambahHari(SENIN, 7), isnJum));
  });
  it("is null when the organisation has no open weekday", () => {
    expect(anjakanHariBuka(SENIN, selasa, tutupSemua)).toBeNull();
  });
  it("the copy's day 0 is always open, for every seed day and clone day of a few weeks", () => {
    for (let a = 0; a < 14; a++) {
      for (let b = 0; b < 14; b++) {
        const semai = tambahHari(SENIN, a);
        const hari = anjakanHariBuka(semai, tambahHari(SENIN, b), isnJum) ?? Number.NaN;
        const nol = hariBukaPertama(semai, isnJum) ?? "";
        expect(hariBuka(tambahHari(nol, hari), isnJum)).toBe(true);
        expect(tambahHari(nol, hari)).toBe(hariBukaPertama(tambahHari(SENIN, b), isnJum));
      }
    }
  });
});

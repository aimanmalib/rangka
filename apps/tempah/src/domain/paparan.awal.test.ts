// `tarikhAwal`: the date the day grid opens on (J1-2 D, J17-1). Validates R5, R8. The week is built from `hariMingguTarikh`.

import { hariMingguTarikh, type Tetapan, tambahHari, tempatanKeUtc } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hadHariUjian, ISNIN, slotUjian } from "../ujian/dasarTempahan";
import type { WaktuOperasiHari } from "./hariBuka";
import { tarikhAwal, tarikhGridDibuka } from "./paparan";
import { janaSlot } from "./slot";

const ZON = "Asia/Kuala_Lumpur";
const TUTUP = 17 * 60;
/** Start of the last slot of an open day, from the slot length (not a typed-in number). */
const MULA_SLOT_AKHIR = TUTUP - slotUjian;

function minggu(terbuka: (i: number) => boolean): WaktuOperasiHari {
  const hasil: Record<string, unknown> = {};
  for (let i = 0; i < 7; i++) {
    hasil[hariMingguTarikh(tambahHari(ISNIN, i))] = terbuka(i) ? { buka: "08:00", tutup: "17:00" } : null;
  }
  return hasil;
}
const isnJum = minggu((i) => i < 5);
const tutupSemua = minggu(() => false);
const sabtu = tambahHari(ISNIN, 5);
const ahad = tambahHari(ISNIN, 6);
const isnin2 = tambahHari(ISNIN, 7);
const jumaat = tambahHari(ISNIN, 4);
const had = hadHariUjian;

/** What the page computes: does `hariIni` still hold a bookable slot at `minit` local minutes? */
function masihAdaSlot(hariIni: string, minit: number, wo: WaktuOperasiHari, hariKeHadapan: number): boolean {
  const mula = tempatanKeUtc(hariIni, minit, ZON);
  if (mula === null) throw new Error("test time does not exist");
  return janaSlot({
    tarikh: hariIni,
    zon: ZON,
    waktuOperasi: wo as Tetapan["waktuOperasi"],
    panjangSlotMinit: slotUjian,
    hariKeHadapan,
    sekarang: new Date(mula),
  }).some((s) => s.boleh);
}

describe("tarikhAwal", () => {
  it("an open today with a slot left is kept, with no jump", () => {
    expect(tarikhAwal(undefined, ISNIN, had, isnJum, true)).toEqual({ tarikh: ISNIN, dilompat: false });
  });

  it("a closed today jumps to the first open date within the window, and says it was closed", () => {
    const hasil = { tarikh: isnin2, dilompat: true, sebab: "tutup" };
    expect(tarikhAwal(undefined, sabtu, had, isnJum, false)).toEqual(hasil);
    expect(tarikhAwal(undefined, ahad, had, isnJum, false)).toEqual(hasil);
  });

  it("an invalid, past or out-of-range ?tarikh counts as none", () => {
    const jauh = tambahHari(sabtu, had + 1);
    for (const nilai of ["esok", "2030-02-30", tambahHari(sabtu, -1), jauh, ""]) {
      expect(tarikhAwal(nilai, sabtu, had, isnJum, false)).toEqual({ tarikh: isnin2, dilompat: true, sebab: "tutup" });
    }
  });

  it("an explicit ?tarikh on a closed day is the visitor's choice and is kept", () => {
    expect(tarikhAwal(ahad, sabtu, had, isnJum, false)).toEqual({ tarikh: ahad, dilompat: false });
    expect(tarikhAwal(sabtu, sabtu, had, isnJum, false)).toEqual({ tarikh: sabtu, dilompat: false });
  });

  it("an explicit open ?tarikh is kept, even when today is closed", () => {
    const sasaran = tambahHari(ISNIN, 9);
    expect(tarikhAwal(sasaran, sabtu, had, isnJum, false)).toEqual({ tarikh: sasaran, dilompat: false });
  });

  it("no open day in the window: today, no jump", () => {
    expect(tarikhAwal(undefined, sabtu, had, tutupSemua, false)).toEqual({ tarikh: sabtu, dilompat: false });
    // the first open date lies beyond hariKeHadapan = 1
    expect(tarikhAwal(undefined, sabtu, 1, isnJum, false)).toEqual({ tarikh: sabtu, dilompat: false });
    expect(tarikhAwal(undefined, sabtu, 2, isnJum, false)).toEqual({ tarikh: isnin2, dilompat: true, sebab: "tutup" });
  });

  it("the date jumped to is always inside today … today + hariKeHadapan", () => {
    for (let i = 0; i < 14; i++) {
      const hariIni = tambahHari(ISNIN, i);
      const { tarikh } = tarikhAwal(undefined, hariIni, 3, isnJum, false);
      expect(tarikh >= hariIni).toBe(true);
      expect(tarikh <= tambahHari(hariIni, 3)).toBe(true);
    }
  });
});

describe("tarikhAwal when today's slots have passed (J17-1)", () => {
  it("a weekday before the last slot starts stays today", () => {
    const ada = masihAdaSlot(ISNIN, MULA_SLOT_AKHIR - 1, isnJum, had);
    expect(ada).toBe(true);
    expect(tarikhAwal(undefined, ISNIN, had, isnJum, ada)).toEqual({ tarikh: ISNIN, dilompat: false });
  });

  it("the same weekday once the last slot has started jumps to the next weekday, with the new reason", () => {
    const ada = masihAdaSlot(ISNIN, MULA_SLOT_AKHIR, isnJum, had);
    expect(ada).toBe(false);
    expect(tarikhAwal(undefined, ISNIN, had, isnJum, ada)).toEqual({
      tarikh: tambahHari(ISNIN, 1),
      dilompat: true,
      sebab: "berlalu",
    });
  });

  it("a Friday evening jumps to Monday", () => {
    const ada = masihAdaSlot(jumaat, TUTUP + 60, isnJum, had);
    expect(tarikhAwal(undefined, jumaat, had, isnJum, ada)).toEqual({
      tarikh: isnin2,
      dilompat: true,
      sebab: "berlalu",
    });
  });

  it("a valid ?tarikh of today after hours stays today", () => {
    const ada = masihAdaSlot(ISNIN, TUTUP + 60, isnJum, had);
    expect(ada).toBe(false);
    expect(tarikhAwal(ISNIN, ISNIN, had, isnJum, ada)).toEqual({ tarikh: ISNIN, dilompat: false });
  });

  it("a closed today keeps the old reason whatever the slot flag says", () => {
    expect(tarikhAwal(undefined, sabtu, had, isnJum, true)).toEqual({ tarikh: isnin2, dilompat: true, sebab: "tutup" });
  });

  it("nothing left today and no later open day in the window: stays today", () => {
    expect(tarikhAwal(undefined, jumaat, 2, isnJum, false)).toEqual({ tarikh: jumaat, dilompat: false });
    expect(tarikhAwal(undefined, ISNIN, 0, isnJum, false)).toEqual({ tarikh: ISNIN, dilompat: false });
    expect(tarikhAwal(undefined, ISNIN, had, tutupSemua, false)).toEqual({ tarikh: ISNIN, dilompat: false });
  });

  // Validates R8 (J17-1): for any open weekday and any minute from the last slot start to midnight, the grid opens on
  // a later open day inside the window, or on today when the window holds none.
  it("property: after the last slot start the result is a later open day in the window, or today when none", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 20 }),
        fc.integer({ min: 0, max: 14 }),
        fc.integer({ min: MULA_SLOT_AKHIR, max: 24 * 60 - 1 }),
        (hariKe, hariKeHadapan, minit) => {
          const hariIni = tambahHari(ISNIN, hariKe);
          if (hariKe % 7 > 4) return; // open weekdays only
          const ada = masihAdaSlot(hariIni, minit, isnJum, hariKeHadapan);
          expect(ada).toBe(false);
          const hasil = tarikhAwal(undefined, hariIni, hariKeHadapan, isnJum, ada);
          const adaHariBuka = Array.from({ length: hariKeHadapan }, (_, i) => tambahHari(hariIni, i + 1)).find(
            (d) => hariMingguTarikh(d) !== "sab" && hariMingguTarikh(d) !== "aha",
          );
          if (adaHariBuka === undefined) {
            expect(hasil).toEqual({ tarikh: hariIni, dilompat: false });
            return;
          }
          expect(hasil).toEqual({ tarikh: adaHariBuka, dilompat: true, sebab: "berlalu" });
          expect(hasil.tarikh > hariIni).toBe(true);
          expect(hasil.tarikh <= tambahHari(hariIni, hariKeHadapan)).toBe(true);
        },
      ),
    );
  });
});

describe("tarikhGridDibuka (J17-2): the one rule shared by the page and the demo clone", () => {
  function pada(hari: string, minit: number) {
    const mula = tempatanKeUtc(hari, minit, ZON);
    if (mula === null) throw new Error("test time does not exist");
    return tarikhGridDibuka({
      sekarang: new Date(mula),
      zon: ZON,
      waktuOperasi: isnJum as Tetapan["waktuOperasi"],
      panjangSlotMinit: slotUjian,
      hariKeHadapan: had,
    });
  }

  it("gives what tarikhAwal gives with today's slots from janaSlot, with no ?tarikh", () => {
    for (const [hari, minit] of [
      [ISNIN, MULA_SLOT_AKHIR - 1],
      [ISNIN, MULA_SLOT_AKHIR],
      [jumaat, TUTUP + 60],
      [sabtu, 600],
      [ahad, 0],
    ] as const) {
      const ada = masihAdaSlot(hari, minit, isnJum, had);
      expect(pada(hari, minit)).toEqual(tarikhAwal(undefined, hari, had, isnJum, ada));
    }
  });

  it("Friday after hours and Saturday both open on Monday", () => {
    expect(pada(jumaat, TUTUP + 60).tarikh).toBe(isnin2);
    expect(pada(sabtu, 600).tarikh).toBe(isnin2);
  });
});

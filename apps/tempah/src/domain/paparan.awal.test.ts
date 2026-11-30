// `tarikhAwal`: the date the day grid opens on (J1-2 D). Validates R5, R8. The week is built from `hariMingguTarikh`.

import { hariMingguTarikh, tambahHari } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { hadHariUjian, ISNIN } from "../ujian/dasarTempahan";
import type { WaktuOperasiHari } from "./hariBuka";
import { tarikhAwal } from "./paparan";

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
const had = hadHariUjian;

describe("tarikhAwal", () => {
  it("an open today is kept, with no jump", () => {
    expect(tarikhAwal(undefined, ISNIN, had, isnJum)).toEqual({ tarikh: ISNIN, dilompat: false });
  });

  it("a closed today jumps to the first open date within the window, and says so", () => {
    const isnin2 = tambahHari(ISNIN, 7);
    expect(tarikhAwal(undefined, sabtu, had, isnJum)).toEqual({ tarikh: isnin2, dilompat: true });
    expect(tarikhAwal(undefined, ahad, had, isnJum)).toEqual({ tarikh: isnin2, dilompat: true });
  });

  it("an invalid, past or out-of-range ?tarikh counts as none", () => {
    const jauh = tambahHari(sabtu, had + 1);
    for (const nilai of ["esok", "2030-02-30", tambahHari(sabtu, -1), jauh, ""]) {
      expect(tarikhAwal(nilai, sabtu, had, isnJum)).toEqual({ tarikh: tambahHari(ISNIN, 7), dilompat: true });
    }
  });

  it("an explicit ?tarikh on a closed day is the visitor's choice and is kept", () => {
    expect(tarikhAwal(ahad, sabtu, had, isnJum)).toEqual({ tarikh: ahad, dilompat: false });
    expect(tarikhAwal(sabtu, sabtu, had, isnJum)).toEqual({ tarikh: sabtu, dilompat: false });
  });

  it("an explicit open ?tarikh is kept, even when today is closed", () => {
    const sasaran = tambahHari(ISNIN, 9);
    expect(tarikhAwal(sasaran, sabtu, had, isnJum)).toEqual({ tarikh: sasaran, dilompat: false });
  });

  it("no open day in the window: today, no jump", () => {
    expect(tarikhAwal(undefined, sabtu, had, tutupSemua)).toEqual({ tarikh: sabtu, dilompat: false });
    // the first open date lies beyond hariKeHadapan = 1
    expect(tarikhAwal(undefined, sabtu, 1, isnJum)).toEqual({ tarikh: sabtu, dilompat: false });
    expect(tarikhAwal(undefined, sabtu, 2, isnJum)).toEqual({ tarikh: tambahHari(ISNIN, 7), dilompat: true });
  });

  it("the date jumped to is always inside today … today + hariKeHadapan", () => {
    for (let i = 0; i < 14; i++) {
      const hariIni = tambahHari(ISNIN, i);
      const { tarikh } = tarikhAwal(undefined, hariIni, 3, isnJum);
      expect(tarikh >= hariIni).toBe(true);
      expect(tarikh <= tambahHari(hariIni, 3)).toBe(true);
    }
  });
});

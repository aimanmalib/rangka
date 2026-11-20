// Grid view model (R5, R8): the date parameter, the date strip, the type filter and the cells of the grid.

import { satuNilai } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { hadHariUjian, ISNIN, SEKARANG, SELASA, slotUjian, utc, waktuKerja } from "../ujian/dasarTempahan";
import {
  binaGrid,
  formatMinit,
  jenisDipilih,
  pautanHari,
  senaraiTarikh,
  tarikhDipilih,
  tarikhPanjang,
  tarikhRingkas,
} from "./paparan";
import { janaSlot } from "./slot";

const had = hadHariUjian;

describe("tarikhDipilih", () => {
  it("keeps a real date inside the range, ends included", () => {
    expect(tarikhDipilih(SELASA, ISNIN, had)).toBe(SELASA);
    expect(tarikhDipilih(ISNIN, ISNIN, had)).toBe(ISNIN);
    const akhir = senaraiTarikh(ISNIN, had).at(-1) ?? "";
    expect(tarikhDipilih(akhir, ISNIN, had)).toBe(akhir);
  });

  it("falls back to today for a missing, malformed, past or too far date", () => {
    const akhir = senaraiTarikh(ISNIN, had).at(-1) ?? "";
    const lewat = senaraiTarikh(akhir, 1).at(-1) ?? "";
    for (const nilai of [undefined, "", "esok", "2030-1-8", "2030-02-30", "2029-12-31", lewat]) {
      expect(tarikhDipilih(nilai, ISNIN, had)).toBe(ISNIN);
    }
  });

  it("uses the first value of a repeated parameter", () => {
    expect(satuNilai([SELASA, "x"])).toBe(SELASA);
    expect(tarikhDipilih([SELASA, "x"], ISNIN, had)).toBe(SELASA);
  });

  it("allows only today when the setting is 0 days ahead", () => {
    expect(tarikhDipilih(SELASA, ISNIN, 0)).toBe(ISNIN);
    expect(senaraiTarikh(ISNIN, 0)).toEqual([ISNIN]);
  });
});

describe("senaraiTarikh", () => {
  it("lists today and one date per day up to the setting, in order", () => {
    const s = senaraiTarikh(ISNIN, had);
    expect(s).toHaveLength(had + 1);
    expect(s[0]).toBe(ISNIN);
    expect(s[1]).toBe(SELASA);
    expect([...s].sort()).toEqual(s);
  });
});

describe("jenisDipilih", () => {
  const jenis = [{ kunci: "a" }, { kunci: "b" }];
  it("accepts only a type that is in the settings", () => {
    expect(jenisDipilih("b", jenis)).toBe("b");
    expect(jenisDipilih(["a", "b"], jenis)).toBe("a");
    expect(jenisDipilih("z", jenis)).toBeUndefined();
    expect(jenisDipilih(undefined, jenis)).toBeUndefined();
    expect(jenisDipilih("", jenis)).toBeUndefined();
  });
});

describe("pautanHari", () => {
  it("builds the organisation path with only the given parameters, escaped", () => {
    expect(pautanHari("sekolah-a", {})).toBe("/o/sekolah-a");
    expect(pautanHari("sekolah-a", { tarikh: SELASA, jenis: "x y" })).toBe(`/o/sekolah-a?tarikh=${SELASA}&jenis=x+y`);
    expect(pautanHari("a/b", { sumber: "s1" })).toBe("/o/a%2Fb?sumber=s1");
  });
});

describe("format", () => {
  it("writes minutes as HH:MM", () => {
    expect(formatMinit(0)).toBe("00:00");
    expect(formatMinit(8 * 60 + 5)).toBe("08:05");
    expect(formatMinit(23 * 60 + 59)).toBe("23:59");
  });

  it("formats a calendar date by its own day in any locale", () => {
    for (const locale of ["ms", "en"]) {
      expect(tarikhPanjang(locale, SELASA)).toContain("8");
      expect(tarikhPanjang(locale, SELASA)).toContain("2030");
      expect(tarikhRingkas(locale, SELASA).nombor).toBe("8");
      expect(tarikhRingkas(locale, SELASA).hari.length).toBeGreaterThan(0);
    }
  });
});

describe("binaGrid", () => {
  const slot = janaSlot({
    tarikh: SELASA,
    zon: "UTC",
    waktuOperasi: waktuKerja,
    panjangSlotMinit: slotUjian,
    hariKeHadapan: had,
    sekarang: SEKARANG,
  });
  const dua = ["s1", "s2"];

  it("gives one row per slot and one cell per sumber, in the given order", () => {
    const g = binaGrid(slot, dua, []);
    expect(g).toHaveLength(slot.length);
    expect(g[0]?.masa).toBe("08:00");
    expect(new Set(g.map((r) => r.kunci)).size).toBe(g.length);
    for (const r of g) expect(r.sel.map((c) => c.sumberId)).toEqual(dua);
    expect(g.flatMap((r) => r.sel).every((c) => c.keadaan === "bebas" && c.tajuk === null)).toBe(true);
  });

  it("carries the slot's instants, local minutes and start and end labels on each row", () => {
    const g = binaGrid(slot, dua, []);
    for (const [i, r] of g.entries()) {
      expect(r).toMatchObject({ mula: slot[i]?.mula, tamat: slot[i]?.tamat });
      expect(r.tamatMinit - r.mulaMinit).toBe(slotUjian);
      expect(r.masaTamat).toBe(formatMinit(r.tamatMinit));
    }
    expect(g[0]?.masaTamat).toBe(g[1]?.masa); // back-to-back rows: the end label of one is the start label of the next
  });

  it("marks only the covered slots of the right sumber as taken, with the title", () => {
    const g = binaGrid(slot, dua, [
      {
        id: "t1",
        sumber_id: "s2",
        mula: utc(SELASA, 8),
        tamat: utc(SELASA, 9),
        tajuk: " Mesyuarat ",
        status: "diluluskan",
      },
    ]);
    const s2 = g.map((r) => r.sel[1]);
    const ambil = (slotMasa: string) => g.findIndex((r) => r.masa === slotMasa);
    expect(s2[ambil("08:00")]).toMatchObject({ keadaan: "diambil", tajuk: "Mesyuarat", menunggu: false });
    expect(s2[ambil("08:30")]?.keadaan).toBe("diambil");
    expect(s2[ambil("09:00")]?.keadaan).toBe("bebas"); // back-to-back: the end is free
    expect(g.every((r) => r.sel[0]?.keadaan === "bebas")).toBe(true);
  });

  it("flags a pending tempahan and treats a blank title as no title", () => {
    const g = binaGrid(slot, dua, [
      { id: "t1", sumber_id: "s1", mula: utc(SELASA, 8), tamat: utc(SELASA, 8, 30), tajuk: "  ", status: "menunggu" },
    ]);
    expect(g[0]?.sel[0]).toEqual({
      sumberId: "s1",
      keadaan: "diambil",
      tajuk: null,
      menunggu: true,
      tempahanId: "t1",
      sambungan: false,
    });
  });

  it("shows past slots as not bookable and keeps a taken past slot as taken", () => {
    const hariIni = janaSlot({
      tarikh: ISNIN,
      zon: "UTC",
      waktuOperasi: waktuKerja,
      panjangSlotMinit: slotUjian,
      hariKeHadapan: had,
      sekarang: new Date(utc(ISNIN, 10)),
    });
    const g = binaGrid(
      hariIni,
      ["s1"],
      [{ id: "t1", sumber_id: "s1", mula: utc(ISNIN, 8), tamat: utc(ISNIN, 8, 30), tajuk: null, status: "diluluskan" }],
    );
    expect(g[0]?.sel[0]?.keadaan).toBe("diambil");
    expect(g[1]?.sel[0]?.keadaan).toBe("tidakBoleh");
    expect(g.at(-1)?.sel[0]?.keadaan).toBe("bebas");
  });

  it("ignores a tempahan of a sumber that is not shown", () => {
    const g = binaGrid(
      slot,
      ["s1"],
      [{ id: "t1", sumber_id: "lain", mula: utc(SELASA, 8), tamat: utc(SELASA, 9), tajuk: "x", status: "diluluskan" }],
    );
    expect(g.every((r) => r.sel[0]?.keadaan === "bebas")).toBe(true);
  });

  describe("sambungan", () => {
    const kol = (g: ReturnType<typeof binaGrid>, i: number) => g.map((r) => r.sel[i]);

    it("is false in the first cell of a tempahan and true in the cells that follow it", () => {
      const g = binaGrid(slot, dua, [
        {
          id: "t1",
          sumber_id: "s1",
          mula: utc(SELASA, 8),
          tamat: utc(SELASA, 9, 30),
          tajuk: "A",
          status: "diluluskan",
        },
      ]);
      const s1 = kol(g, 0);
      expect(s1.slice(0, 3).map((c) => c?.sambungan)).toEqual([false, true, true]);
      expect(s1.slice(0, 3).every((c) => c?.tempahanId === "t1")).toBe(true);
      expect(s1[3]).toMatchObject({ keadaan: "bebas", sambungan: false, tempahanId: null });
      expect(kol(g, 1).every((c) => !c?.sambungan)).toBe(true);
    });

    it("is false for a different tempahan right after one", () => {
      const g = binaGrid(slot, dua, [
        { id: "t1", sumber_id: "s1", mula: utc(SELASA, 8), tamat: utc(SELASA, 9), tajuk: "A", status: "diluluskan" },
        { id: "t2", sumber_id: "s1", mula: utc(SELASA, 9), tamat: utc(SELASA, 10), tajuk: "B", status: "menunggu" },
      ]);
      expect(
        kol(g, 0)
          .slice(0, 4)
          .map((c) => [c?.tempahanId, c?.sambungan]),
      ).toEqual([
        ["t1", false],
        ["t1", true],
        ["t2", false],
        ["t2", true],
      ]);
    });

    it("is broken by a free gap between two tempahan", () => {
      const g = binaGrid(slot, dua, [
        {
          id: "t1",
          sumber_id: "s1",
          mula: utc(SELASA, 8),
          tamat: utc(SELASA, 8, 30),
          tajuk: "A",
          status: "diluluskan",
        },
        {
          id: "t2",
          sumber_id: "s1",
          mula: utc(SELASA, 9),
          tamat: utc(SELASA, 9, 30),
          tajuk: "A",
          status: "diluluskan",
        },
      ]);
      const s1 = kol(g, 0);
      expect(s1[1]?.keadaan).toBe("bebas");
      expect(s1[2]).toMatchObject({ tempahanId: "t2", sambungan: false });
    });
  });

  it("gives no rows for a closed day", () => {
    const tutup = janaSlot({
      tarikh: "2030-01-12", // Saturday, closed in the fixture
      zon: "UTC",
      waktuOperasi: waktuKerja,
      panjangSlotMinit: slotUjian,
      hariKeHadapan: had,
      sekarang: SEKARANG,
    });
    expect(binaGrid(tutup, dua, [])).toEqual([]);
  });
});

// Worked examples of the report maths (R13, R4). The property test (laporan.property.test.ts) covers the general rule;
// these pin the edges: an empty expected list, extras, not-final sesi, the local-midnight cut, a clock-change day.

import { describe, expect, it } from "vitest";
import { binaLaporan, type SesiLaporan, sesiDalamTempoh } from "./laporan";

const MINIT = 60_000;
const KL = "Asia/Kuala_Lumpur";
/** Well after every sesi below has run. */
const KEMUDIAN = Date.UTC(2031, 0, 1);

function sesi(id: string, mula: number, ganti: Partial<SesiLaporan> = {}): SesiLaporan {
  return {
    id,
    tajuk: `Sesi ${id}`,
    jenis: "kelas",
    mula,
    panjangMinit: 30,
    status: "ditutup",
    jangkaan: [],
    kehadiran: [],
    ...ganti,
  };
}

const hari = { dari: "2030-01-08", hingga: "2030-01-08" };
/** 09:00 on 2030-01-08 in Kuala Lumpur (UTC+8). */
const PAGI = Date.UTC(2030, 0, 8, 1);

function bina(s: SesiLaporan[], sekarang = KEMUDIAN, zonMasa = KL, tempoh = hari) {
  return binaLaporan({ tempoh, zonMasa, sesi: s, sekarang });
}

describe("binaLaporan: one sesi", () => {
  it("counts hadir, lewat, absent and gives the percentage of the expected people", () => {
    const h = bina([
      sesi("a", PAGI, {
        jangkaan: ["p1", "p2", "p3", "p4"],
        kehadiran: [
          { penggunaId: "p1", status: "hadir" },
          { penggunaId: "p2", status: "lewat" },
        ],
      }),
    ]);
    expect(h.sesi).toEqual([
      {
        sesiId: "a",
        tajuk: "Sesi a",
        jenis: "kelas",
        mula: PAGI,
        y: 4,
        hadir: 1,
        lewat: 1,
        tidakHadir: 2,
        tambahan: 0,
        peratus: 50,
        muktamad: true,
      },
    ]);
  });

  it("gives no percentage for an empty expected list, in the row, the person list and the total", () => {
    const h = bina([sesi("a", PAGI)]);
    expect(h.sesi[0]).toMatchObject({ y: 0, tidakHadir: 0, peratus: null });
    expect(h.orang).toEqual([]);
    expect(h.jumlah).toMatchObject({ y: 0, peratus: null, bilBelumMuktamad: 0 });
  });

  it("counts extras apart and never in x, y or a percentage, or for the person", () => {
    const h = bina([
      sesi("a", PAGI, {
        jangkaan: ["p1"],
        kehadiran: [
          { penggunaId: "p1", status: "hadir" },
          { penggunaId: "luar", status: "hadir" },
          { penggunaId: "luar2", status: "lewat" },
        ],
      }),
    ]);
    expect(h.sesi[0]).toMatchObject({ y: 1, hadir: 1, lewat: 0, tidakHadir: 0, tambahan: 2, peratus: 100 });
    expect(h.orang.map((o) => o.penggunaId)).toEqual(["p1"]);
    expect(h.jumlah).toMatchObject({ y: 1, hadir: 1, tambahan: 2, peratus: 100 });
  });

  it("does not credit a person with a mark in a sesi where they were not expected", () => {
    const h = bina([
      sesi("a", PAGI, { jangkaan: ["p1"], kehadiran: [] }),
      sesi("b", PAGI + 60 * MINIT, { jangkaan: ["p2"], kehadiran: [{ penggunaId: "p1", status: "hadir" }] }),
    ]);
    const p1 = h.orang.find((o) => o.penggunaId === "p1");
    expect(p1).toMatchObject({ dijangka: 1, hadir: 0, lewat: 0, hadirJumlah: 0, peratus: 0 });
  });
});

describe("binaLaporan: sesi that are not final", () => {
  it("lists an open sesi as not final and keeps it out of the person percentage and the total", () => {
    const buka = sesi("buka", PAGI, {
      status: "dibuka",
      jangkaan: ["p1"],
      kehadiran: [{ penggunaId: "p1", status: "hadir" }],
    });
    const h = bina([buka], PAGI + 5 * MINIT);
    expect(h.sesi[0]).toMatchObject({ muktamad: false, y: 1, hadir: 1, peratus: 100 });
    expect(h.orang).toEqual([
      { penggunaId: "p1", dijangka: 0, hadir: 0, lewat: 0, hadirJumlah: 0, peratus: null, belumMuktamad: 1 },
    ]);
    expect(h.jumlah).toEqual({
      y: 0,
      hadir: 0,
      lewat: 0,
      tidakHadir: 0,
      tambahan: 0,
      peratus: null,
      bilBelumMuktamad: 1,
    });
  });

  it("treats a sesi that is not yet started (clock set back) as not final", () => {
    const h = bina([sesi("a", PAGI, { status: "dibuka", jangkaan: ["p1"] })], PAGI - MINIT);
    expect(h.sesi[0]?.muktamad).toBe(false);
    expect(h.orang[0]).toMatchObject({ dijangka: 0, belumMuktamad: 1 });
  });

  it("reads an open sesi past its planned length as final, without any write", () => {
    const h = bina([sesi("a", PAGI, { status: "dibuka", jangkaan: ["p1"] })], PAGI + 30 * MINIT);
    expect(h.sesi[0]).toMatchObject({ muktamad: true, tidakHadir: 1 });
    expect(h.orang[0]).toMatchObject({ dijangka: 1, hadirJumlah: 0, peratus: 0, belumMuktamad: 0 });
  });

  it("gives a person expected only in an open sesi no percentage but counts the sesi as not final", () => {
    const h = bina(
      [
        sesi("tutup", PAGI, { jangkaan: ["p1"], kehadiran: [{ penggunaId: "p1", status: "hadir" }] }),
        sesi("buka", PAGI + 60 * MINIT, { status: "dibuka", jangkaan: ["p1", "p2"] }),
      ],
      PAGI + 70 * MINIT,
    );
    expect(h.orang).toEqual([
      { penggunaId: "p1", dijangka: 1, hadir: 1, lewat: 0, hadirJumlah: 1, peratus: 100, belumMuktamad: 1 },
      { penggunaId: "p2", dijangka: 0, hadir: 0, lewat: 0, hadirJumlah: 0, peratus: null, belumMuktamad: 1 },
    ]);
    expect(h.jumlah.bilBelumMuktamad).toBe(1);
  });
});

describe("binaLaporan: totals and order", () => {
  it("sums the final sesi and gives the percentage of the sums", () => {
    const h = bina([
      sesi("a", PAGI, {
        jangkaan: ["p1", "p2"],
        kehadiran: [
          { penggunaId: "p1", status: "hadir" },
          { penggunaId: "x", status: "hadir" },
        ],
      }),
      sesi("b", PAGI + 60 * MINIT, { jangkaan: ["p1", "p2"], kehadiran: [{ penggunaId: "p2", status: "lewat" }] }),
    ]);
    expect(h.jumlah).toEqual({
      y: 4,
      hadir: 1,
      lewat: 1,
      tidakHadir: 2,
      tambahan: 1,
      peratus: 50,
      bilBelumMuktamad: 0,
    });
  });

  it("sorts sesi by mula then id", () => {
    const h = bina([sesi("b", PAGI), sesi("a", PAGI), sesi("c", PAGI - 60 * MINIT)]);
    expect(h.sesi.map((s) => s.sesiId)).toEqual(["c", "a", "b"]);
  });

  it("counts each expected person once even when the list repeats an id", () => {
    const h = bina([sesi("a", PAGI, { jangkaan: ["p1", "p1"], kehadiran: [{ penggunaId: "p1", status: "hadir" }] })]);
    expect(h.sesi[0]?.y).toBe(1);
    expect(h.orang[0]).toMatchObject({ dijangka: 1, hadir: 1 });
  });
});

describe("sesiDalamTempoh: the local-midnight cut", () => {
  // Kuala Lumpur is UTC+8: local 23:59 on the 8th is 15:59 UTC, local 00:00 on the 9th is 16:00 UTC.
  it("includes 23:59 local on the last day and excludes 00:00 local the next day", () => {
    expect(sesiDalamTempoh(Date.UTC(2030, 0, 8, 15, 59), hari, KL)).toBe(true);
    expect(sesiDalamTempoh(Date.UTC(2030, 0, 8, 16, 0), hari, KL)).toBe(false);
  });

  it("includes 00:00 local on the first day and excludes 23:59 local the day before", () => {
    expect(sesiDalamTempoh(Date.UTC(2030, 0, 7, 16, 0), hari, KL)).toBe(true);
    expect(sesiDalamTempoh(Date.UTC(2030, 0, 7, 15, 59), hari, KL)).toBe(false);
  });

  it("uses the zone, not UTC", () => {
    const utc = Date.UTC(2030, 0, 8, 20); // 04:00 on the 9th in Kuala Lumpur
    expect(sesiDalamTempoh(utc, hari, "UTC")).toBe(true);
    expect(sesiDalamTempoh(utc, hari, KL)).toBe(false);
  });

  it("cuts correctly on a 23-hour day and a 25-hour day (America/New_York)", () => {
    const musim = { dari: "2030-03-10", hingga: "2030-03-10" };
    // Midnight of the 10th is 05:00 UTC (EST); midnight of the 11th is 04:00 UTC (EDT): 23 hours.
    expect(sesiDalamTempoh(Date.UTC(2030, 2, 10, 4, 59), musim, "America/New_York")).toBe(false);
    expect(sesiDalamTempoh(Date.UTC(2030, 2, 10, 5, 0), musim, "America/New_York")).toBe(true);
    expect(sesiDalamTempoh(Date.UTC(2030, 2, 11, 3, 59), musim, "America/New_York")).toBe(true);
    expect(sesiDalamTempoh(Date.UTC(2030, 2, 11, 4, 0), musim, "America/New_York")).toBe(false);
    const gugur = { dari: "2030-11-03", hingga: "2030-11-03" };
    // Midnight of the 3rd is 04:00 UTC (EDT); midnight of the 4th is 05:00 UTC (EST): 25 hours.
    expect(sesiDalamTempoh(Date.UTC(2030, 10, 4, 4, 59), gugur, "America/New_York")).toBe(true);
    expect(sesiDalamTempoh(Date.UTC(2030, 10, 4, 5, 0), gugur, "America/New_York")).toBe(false);
  });

  it("is false for a date that is not real", () => {
    expect(sesiDalamTempoh(PAGI, { dari: "2030-02-30", hingga: "2030-03-01" }, KL)).toBe(false);
  });

  it("drops sesi outside the period from the report", () => {
    const h = bina([sesi("dalam", Date.UTC(2030, 0, 8, 15, 59)), sesi("luar", Date.UTC(2030, 0, 8, 16, 0))]);
    expect(h.sesi.map((s) => s.sesiId)).toEqual(["dalam"]);
  });
});

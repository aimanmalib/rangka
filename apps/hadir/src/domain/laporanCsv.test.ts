// The CSV rows of the attendance report (R13): header order of each kind, local times across a DST change, the empty
// percentage rules, absent rows for final sesi only, extras and the manual flag. Fixtures only; no default is asserted.

import { parse } from "csv-parse/sync";
import { describe, expect, it } from "vitest";
import { KL, NY, sesiContoh, teksContoh } from "../ujian/bantuLaporanCsv";
import type { BarisSesiLaporan } from "./laporan";
import {
  type BarisKehadiranEksport,
  type BarisOrangEksport,
  type BarisSesiEksport,
  barisDipilih,
  barisKehadiranEksport,
  csvLaporanHadir,
  type DataKehadiranSesi,
  jenisBaris,
  pautanCsvHadir,
  type RekodKehadiranMentah,
  tamatLaporan,
} from "./laporanCsv";

const MINIT = 60_000;

const baca = (csv: string) => parse(csv, { bom: true }) as string[][];

describe("barisDipilih and pautanCsvHadir", () => {
  it("accepts the three kinds and falls back to sesi", () => {
    for (const j of jenisBaris) expect(barisDipilih(j)).toBe(j);
    for (const salah of [null, undefined, "semua", ""]) expect(barisDipilih(salah)).toBe("sesi");
  });

  it("builds an encoded path with the locale prefix", () => {
    expect(pautanCsvHadir("ms", "sk-contoh", "bulan", "2030-01-01", "orang")).toBe(
      "/ms/o/sk-contoh/laporan/csv?tempoh=bulan&tarikh=2030-01-01&baris=orang",
    );
    expect(pautanCsvHadir("en", "a b", "minggu", "2030-01-08", "sesi")).toContain("/en/o/a%20b/laporan/csv?");
  });
});

describe("tamatLaporan", () => {
  const dasar = { mula: 1000, panjangMinit: 30 };
  it("is empty while not final", () => {
    expect(tamatLaporan({ ...dasar, status: "dibuka", tamat: null }, false)).toBeNull();
  });
  it("is the stored end of a closed sesi", () => {
    expect(tamatLaporan({ ...dasar, status: "ditutup", tamat: 5000 }, true)).toBe(5000);
  });
  it("is the planned end of a sesi that ran out but was not swept yet", () => {
    expect(tamatLaporan({ ...dasar, status: "dibuka", tamat: null }, true)).toBe(1000 + 30 * MINIT);
  });
});

describe("csvLaporanHadir: sesi", () => {
  const csv = (rows: BarisSesiEksport[], t = teksContoh()) => baca(csvLaporanHadir({ baris: "sesi", rows }, t));

  it("writes the header row in column order and one row per sesi", () => {
    const r = csv([sesiContoh()]);
    expect(r[0]).toEqual(teksContoh().kepala.sesi);
    expect(r).toHaveLength(2);
    expect(r[1]).toEqual([
      ...["2030-01-08", "09:00", "09:30", "Kelas A", "Kelas", "MUKTAMAD"],
      ...["4", "2", "1", "1", "2", "75.0"],
    ]);
  });

  it("reads the type label in the locale of the user", () => {
    expect(csv([sesiContoh()], teksContoh(KL, "en"))[1]?.[4]).toBe("Class");
    expect(csv([sesiContoh({ jenis: "tiada-lagi" })])[1]?.[4]).toBe("tiada-lagi");
  });

  it("writes local times across a spring-forward change (the missing hour is skipped)", () => {
    const mula = Date.UTC(2030, 2, 10, 6, 30); // 01:30 EST
    const tamat = Date.UTC(2030, 2, 10, 7, 30); // 03:30 EDT, since 02:30 does not exist that night
    const r = csv([sesiContoh({ mula, tamat })], teksContoh(NY));
    expect(r[1]?.slice(0, 3)).toEqual(["2030-03-10", "01:30", "03:30"]);
  });

  it("gives the local date of mula, not the UTC date", () => {
    const r = csv([sesiContoh({ mula: Date.UTC(2030, 0, 8, 20, 0), tamat: Date.UTC(2030, 0, 8, 20, 30) })]);
    expect(r[1]?.slice(0, 3)).toEqual(["2030-01-09", "04:00", "04:30"]);
  });

  it("leaves the percentage empty when nobody was expected, never 0 or 100", () => {
    const r = csv([sesiContoh({ y: 0, hadir: 0, lewat: 0, tidakHadir: 0, peratus: null })]);
    expect(r[1]?.[11]).toBe("");
  });

  it("leaves the percentage and the end empty while the sesi is not final", () => {
    const r = csv([sesiContoh({ muktamad: false, tamat: null, peratus: 50 })]);
    expect(r[1]?.[2]).toBe("");
    expect(r[1]?.[5]).toBe("BELUM");
    expect(r[1]?.[11]).toBe("");
  });

  it("writes one decimal with a point", () => {
    expect(csv([sesiContoh({ peratus: 100 / 3 })])[1]?.[11]).toBe("33.3");
    expect(csv([sesiContoh({ peratus: 0 })])[1]?.[11]).toBe("0.0");
  });

  it("an empty period is the header row only", () => {
    expect(csv([])).toEqual([teksContoh().kepala.sesi]);
  });
});

describe("csvLaporanHadir: orang", () => {
  const orang = (ganti: Partial<BarisOrangEksport> = {}): BarisOrangEksport => ({
    penggunaId: "u1",
    nama: "Aminah",
    dijangka: 4,
    hadir: 2,
    lewat: 1,
    hadirJumlah: 3,
    peratus: 75,
    belumMuktamad: 1,
    ...ganti,
  });
  const csv = (rows: BarisOrangEksport[]) => baca(csvLaporanHadir({ baris: "orang", rows }, teksContoh()));

  it("writes name, expected (final), attended, percentage, not-final", () => {
    const r = csv([orang()]);
    expect(r[0]).toEqual(teksContoh().kepala.orang);
    expect(r[1]).toEqual(["Aminah", "4", "3", "75.0", "1"]);
  });

  it("leaves the percentage empty when no final sesi expected the person", () => {
    expect(csv([orang({ dijangka: 0, hadir: 0, lewat: 0, hadirJumlah: 0, peratus: null })])[1]?.[3]).toBe("");
  });
});

describe("barisKehadiranEksport and its CSV", () => {
  const rekod = (id: string, ganti: Partial<RekodKehadiranMentah> = {}): RekodKehadiranMentah => ({
    penggunaId: id,
    status: "hadir",
    pada: Date.UTC(2030, 0, 8, 1, 5),
    dijangka: true,
    manual: false,
    ...ganti,
  });
  const dasar = (sesiId: string, ganti: Partial<BarisSesiEksport> = {}): BarisSesiLaporan => {
    const { tamat: _tamat, ...s } = sesiContoh({ sesiId, ...ganti });
    return s;
  };
  const nama = new Map([
    ["a", "Aminah"],
    ["b", "Bakar"],
    ["c", "Chong"],
    ["x", "Tetamu"],
  ]);
  const data = (d: Record<string, DataKehadiranSesi>) => new Map(Object.entries(d));
  const csv = (rows: BarisKehadiranEksport[]) => baca(csvLaporanHadir({ baris: "kehadiran", rows }, teksContoh()));

  it("adds an absent row for each expected person without a record, in a final sesi", () => {
    const rows = barisKehadiranEksport(
      [dasar("s1")],
      data({ s1: { jangkaan: ["a", "b", "c"], kehadiran: [rekod("b")] } }),
      nama,
    );
    expect(rows.map((r) => [r.nama, r.status])).toEqual([
      ["Aminah", "tidakHadir"],
      ["Bakar", "hadir"],
      ["Chong", "tidakHadir"],
    ]);
    const r = csv(rows);
    expect(r[0]).toEqual(teksContoh().kepala.kehadiran);
    expect(r[1]).toEqual([
      "2030-01-08",
      "09:00",
      "Kelas A",
      "Kelas",
      "Aminah",
      "TIADA",
      "",
      "DIJANGKA",
      "",
      "MUKTAMAD",
    ]);
    expect(r[2]?.slice(4)).toEqual(["Bakar", "HADIR", "09:05", "DIJANGKA", "", "MUKTAMAD"]);
  });

  it("adds no absent row for a sesi that is not final", () => {
    const rows = barisKehadiranEksport(
      [dasar("s1", { muktamad: false })],
      data({ s1: { jangkaan: ["a", "b"], kehadiran: [rekod("b")] } }),
      nama,
    );
    expect(rows.map((r) => r.nama)).toEqual(["Bakar"]);
    expect(csv(rows)[1]?.[9]).toBe("BELUM");
  });

  it("marks an extra, a late status and the manual flag", () => {
    const rows = barisKehadiranEksport(
      [dasar("s1")],
      data({
        s1: {
          jangkaan: ["a"],
          kehadiran: [rekod("a", { status: "lewat", manual: true }), rekod("x", { dijangka: false })],
        },
      }),
      nama,
    );
    const r = csv(rows);
    expect(r[1]?.slice(4)).toEqual(["Aminah", "LEWAT", "09:05", "DIJANGKA", "YA", "MUKTAMAD"]);
    expect(r[2]?.slice(4)).toEqual(["Tetamu", "HADIR", "09:05", "TAMBAHAN", "", "MUKTAMAD"]);
  });

  it("writes the date too when the check-in is on another local day than the sesi", () => {
    const pada = Date.UTC(2030, 0, 9, 3, 0);
    const rows = barisKehadiranEksport(
      [dasar("s1")],
      data({ s1: { jangkaan: ["a"], kehadiran: [rekod("a", { manual: true, pada })] } }),
      nama,
    );
    expect(csv(rows)[1]?.[6]).toBe("2030-01-09 11:00");
  });

  it("keeps the first record of a person and orders sesi first, then names", () => {
    const rows = barisKehadiranEksport(
      [dasar("s1"), dasar("s2", { mula: Date.UTC(2030, 0, 9, 1, 0) })],
      data({
        s1: { jangkaan: [], kehadiran: [rekod("c"), rekod("a"), rekod("a", { status: "lewat" })] },
        s2: { jangkaan: ["b"], kehadiran: [] },
      }),
      nama,
    );
    expect(rows.map((r) => `${r.sesiId}:${r.nama}:${r.status}`)).toEqual([
      "s1:Aminah:hadir",
      "s1:Chong:hadir",
      "s2:Bakar:tidakHadir",
    ]);
  });

  it("is the header row only for no rows", () => {
    expect(csv([])).toEqual([teksContoh().kepala.kehadiran]);
  });
});

// barisCsvLaporan: local dates and times in a fixed zone (including a clock-change date), locale names, guard.

import { parse } from "csv-parse/sync";
import { describe, expect, it } from "vitest";
import { barisCsvLaporan, type TeksCsv } from "./laporanCsv";

const teks: TeksCsv = {
  kepala: ["Tarikh", "Mula", "Tamat", "Sumber", "Tajuk", "Status", "Ditempah oleh"],
  status: { diluluskan: "Diluluskan", menunggu: "Menunggu kelulusan" },
};
const asas = {
  nama_ms: "Dewan Besar",
  nama_en: "Main Hall",
  tajuk: "Latihan",
  status: "diluluskan",
  penempah: "Cikgu Contoh",
};
const hurai = (csv: string): string[][] => parse(csv, { bom: true, relax_column_count: false });

describe("barisCsvLaporan", () => {
  it("writes the header and local date and times of the zone, not UTC", () => {
    // 2030-01-07 02:00–03:30 UTC is 10:00–11:30 in Kuala Lumpur (UTC+8).
    const csv = barisCsvLaporan(
      [{ ...asas, mula: Date.UTC(2030, 0, 7, 2), tamat: Date.UTC(2030, 0, 7, 3, 30) }],
      "Asia/Kuala_Lumpur",
      "ms",
      teks,
    );
    expect(hurai(csv)).toEqual([
      [...teks.kepala],
      ["2030-01-07", "10:00", "11:30", "Dewan Besar", "Latihan", "Diluluskan", "Cikgu Contoh"],
    ]);
  });

  it("uses the English sumber name for locale en and the translated status label", () => {
    const csv = barisCsvLaporan(
      [{ ...asas, status: "menunggu", mula: Date.UTC(2030, 0, 7, 2), tamat: Date.UTC(2030, 0, 7, 3) }],
      "UTC",
      "en",
      teks,
    );
    expect(hurai(csv)[1]).toEqual([
      "2030-01-07",
      "02:00",
      "03:00",
      "Main Hall",
      "Latihan",
      "Menunggu kelulusan",
      "Cikgu Contoh",
    ]);
  });

  it("keeps the local date of the start and the end time when the end is on a later date", () => {
    // 2030-01-07 22:00 to 2030-01-08 01:30 in Kuala Lumpur = 14:00 to 17:30 UTC.
    const csv = barisCsvLaporan(
      [{ ...asas, mula: Date.UTC(2030, 0, 7, 14), tamat: Date.UTC(2030, 0, 7, 17, 30) }],
      "Asia/Kuala_Lumpur",
      "ms",
      teks,
    );
    expect(hurai(csv)[1]?.slice(0, 3)).toEqual(["2030-01-07", "22:00", "01:30"]);
  });

  it("reads the offset of the day on a clock-change date (New York, spring forward 2030-03-10)", () => {
    // 06:59 UTC is 01:59 EST; 07:00 UTC is 03:00 EDT (02:00–02:59 does not exist).
    const csv = barisCsvLaporan(
      [{ ...asas, mula: Date.UTC(2030, 2, 10, 6, 59), tamat: Date.UTC(2030, 2, 10, 8, 0) }],
      "America/New_York",
      "ms",
      teks,
    );
    expect(hurai(csv)[1]?.slice(0, 3)).toEqual(["2030-03-10", "01:59", "04:00"]);
  });

  it("guards a title and a booker name that start like a formula, and writes null as empty cells", () => {
    const csv = barisCsvLaporan(
      [
        {
          ...asas,
          tajuk: "=HYPERLINK(1)",
          penempah: "+60 12",
          mula: Date.UTC(2030, 0, 7),
          tamat: Date.UTC(2030, 0, 7, 1),
        },
        { ...asas, tajuk: null, penempah: null, mula: Date.UTC(2030, 0, 8), tamat: Date.UTC(2030, 0, 8, 1) },
      ],
      "UTC",
      "ms",
      teks,
    );
    const [, a, b] = hurai(csv);
    expect(a?.slice(4)).toEqual(["'=HYPERLINK(1)", "Diluluskan", "'+60 12"]);
    expect(b?.[4]).toBe("");
    expect(b?.[6]).toBe("");
  });

  it("gives only the header for no rows", () => {
    expect(hurai(barisCsvLaporan([], "UTC", "ms", teks))).toEqual([[...teks.kepala]]);
  });
});

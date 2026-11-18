// Worked examples of the utilisation maths (R13, P15). The property test covers the general rule; these pin down
// the edges: a cut at local midnight, clock changes, a leap February, a closed week.

import type { Tetapan } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import {
  hitungPenggunaan,
  peratusPenggunaan,
  type TempahanLaporan,
  tempohLaporan,
  tempohSebelum,
  tempohSelepas,
} from "./penggunaan";

type Waktu = Tetapan["waktuOperasi"];

const tutupSemua: Waktu = { isn: null, sel: null, rab: null, kha: null, jum: null, sab: null, aha: null };
function bukaSemua(buka: string, tutup: string): Waktu {
  const h = { buka, tutup };
  return { isn: h, sel: h, rab: h, kha: h, jum: h, sab: h, aha: h };
}

const tempahan = (mula: number, tamat: number, ganti: Partial<TempahanLaporan> = {}): TempahanLaporan => ({
  sumberId: "s1",
  mula,
  tamat,
  status: "diluluskan",
  ...ganti,
});

function hitung(p: {
  dari: string;
  hingga: string;
  zonMasa: string;
  waktuOperasi: Waktu;
  tempahan?: TempahanLaporan[];
  sumberIds?: string[];
}) {
  const hasil = hitungPenggunaan({ sumberIds: ["s1"], tempahan: [], ...p });
  if (hasil === null) throw new Error("expected a result");
  return hasil;
}

describe("hitungPenggunaan: cut at local midnight", () => {
  // Kuala Lumpur is UTC+8, so local midnight of 2030-01-08 is 2030-01-07 16:00 UTC.
  const kl = {
    dari: "2030-01-08",
    hingga: "2030-01-08",
    zonMasa: "Asia/Kuala_Lumpur",
    waktuOperasi: bukaSemua("08:00", "10:00"),
  };

  it("counts only the part after the start of the period", () => {
    // 23:00 on the 7th to 01:00 on the 8th, local time: one hour is inside.
    const hasil = hitung({ ...kl, tempahan: [tempahan(Date.UTC(2030, 0, 7, 15), Date.UTC(2030, 0, 7, 17))] });
    expect(hasil.baris[0]).toMatchObject({ bil: 1, minitDitempah: 60 });
  });

  it("counts only the part before the end of the period", () => {
    // 23:30 on the 8th to 00:30 on the 9th, local time: half an hour is inside.
    const hasil = hitung({ ...kl, tempahan: [tempahan(Date.UTC(2030, 0, 8, 15, 30), Date.UTC(2030, 0, 8, 16, 30))] });
    expect(hasil.baris[0]).toMatchObject({ bil: 1, minitDitempah: 30 });
  });

  it("does not count a tempahan that only touches the edge", () => {
    const sebelum = tempahan(Date.UTC(2030, 0, 7, 14), Date.UTC(2030, 0, 7, 16)); // ends at local midnight
    const selepas = tempahan(Date.UTC(2030, 0, 8, 16), Date.UTC(2030, 0, 8, 17)); // starts at the next local midnight
    expect(hitung({ ...kl, tempahan: [sebelum, selepas] }).baris[0]).toMatchObject({ bil: 0, minitDitempah: 0 });
  });

  it("uses the organisation zone, not UTC, to place the period", () => {
    const utc = { ...kl, zonMasa: "UTC" };
    const hasil = hitung({ ...utc, tempahan: [tempahan(Date.UTC(2030, 0, 7, 15), Date.UTC(2030, 0, 7, 17))] });
    expect(hasil.baris[0]?.bil).toBe(0);
  });
});

describe("hitungPenggunaan: available minutes", () => {
  it("sums the opening window of every open day and adds nothing for a closed day", () => {
    const waktuOperasi: Waktu = {
      ...tutupSemua,
      isn: { buka: "08:00", tutup: "10:30" },
      rab: { buka: "09:00", tutup: "10:00" },
    };
    const hasil = hitung({ dari: "2030-01-07", hingga: "2030-01-13", zonMasa: "UTC", waktuOperasi });
    expect(hasil.baris[0]?.minitTersedia).toBe(150 + 60);
  });

  it("counts the real minutes on the day the clocks go forward (America/New_York 2030-03-10)", () => {
    const ny = (buka: string, tutup: string) =>
      hitung({
        dari: "2030-03-10",
        hingga: "2030-03-10",
        zonMasa: "America/New_York",
        waktuOperasi: bukaSemua(buka, tutup),
      });
    // 01:00 EST is 06:00 UTC and 04:00 EDT is 08:00 UTC: two real hours, not three.
    expect(ny("01:00", "04:00").baris[0]?.minitTersedia).toBe(120);
    // 02:30 does not exist; the window starts at the first real time, 03:00 EDT.
    expect(ny("02:30", "05:00").baris[0]?.minitTersedia).toBe(120);
    // A whole local day is 23 hours long.
    expect(ny("00:00", "23:59").baris[0]?.minitTersedia).toBe(24 * 60 - 1 - 60);
  });

  it("counts the real minutes on the day the clocks go back (America/New_York 2030-11-03)", () => {
    const hasil = hitung({
      dari: "2030-11-03",
      hingga: "2030-11-03",
      zonMasa: "America/New_York",
      waktuOperasi: bukaSemua("01:00", "04:00"),
    });
    // The first 01:00 is EDT (05:00 UTC) and 04:00 is EST (09:00 UTC): four real hours.
    expect(hasil.baris[0]?.minitTersedia).toBe(240);
  });

  it("counts every day of February in a leap year and in a common year", () => {
    const waktuOperasi = bukaSemua("08:00", "10:00");
    const bulan = (tarikh: string) => {
      const t = tempohLaporan("bulan", tarikh, 1);
      if (t === null) throw new Error("expected a month");
      return { t, hasil: hitung({ ...t, zonMasa: "UTC", waktuOperasi }) };
    };
    const lompat = bulan("2028-02-10");
    expect(lompat.t).toEqual({ dari: "2028-02-01", hingga: "2028-02-29" });
    expect(lompat.hasil.baris[0]?.minitTersedia).toBe(29 * 120);
    const biasa = bulan("2029-02-10");
    expect(biasa.t).toEqual({ dari: "2029-02-01", hingga: "2029-02-28" });
    expect(biasa.hasil.baris[0]?.minitTersedia).toBe(28 * 120);
  });
});

describe("hitungPenggunaan: used minutes and percentages", () => {
  const asas = { dari: "2030-01-07", hingga: "2030-01-13", zonMasa: "UTC", waktuOperasi: bukaSemua("08:00", "10:00") };
  const jam = (hari: number, j: number) => Date.UTC(2030, 0, hari, j);

  it("gives a percentage to one decimal", () => {
    // 60 of 7 × 120 = 840 minutes: 7.142… → 7.1
    const hasil = hitung({ ...asas, tempahan: [tempahan(jam(7, 8), jam(7, 9))] });
    expect(hasil.baris[0]).toMatchObject({ bil: 1, minitDitempah: 60, minitTersedia: 840, peratus: 7.1 });
  });

  it("counts only approved tempahan", () => {
    const lain = (["menunggu", "ditolak", "dibatalkan"] as const).map((status) =>
      tempahan(jam(8, 8), jam(8, 10), { status }),
    );
    const hasil = hitung({ ...asas, tempahan: [...lain, tempahan(jam(9, 8), jam(9, 9))] });
    expect(hasil.baris[0]).toMatchObject({ bil: 1, minitDitempah: 60 });
  });

  it("ignores tempahan of a sumber that is not listed and keeps the order of the list", () => {
    const hasil = hitung({
      ...asas,
      sumberIds: ["b", "a"],
      tempahan: [tempahan(jam(7, 8), jam(7, 9), { sumberId: "a" }), tempahan(jam(7, 8), jam(7, 9), { sumberId: "x" })],
    });
    expect(hasil.baris.map((b) => [b.sumberId, b.bil])).toEqual([
      ["b", 0],
      ["a", 1],
    ]);
  });

  it("totals the rows and gives the overall percentage over all listed sumber", () => {
    const hasil = hitung({
      ...asas,
      sumberIds: ["a", "b"],
      tempahan: [tempahan(jam(7, 8), jam(7, 10), { sumberId: "a" }), tempahan(jam(8, 8), jam(8, 9), { sumberId: "b" })],
    });
    expect(hasil.jumlah).toEqual({ bil: 2, minitDitempah: 180, minitTersedia: 1680, peratus: 10.7 });
  });

  it("gives null, not NaN, when nothing was available", () => {
    const hasil = hitung({
      ...asas,
      waktuOperasi: tutupSemua,
      sumberIds: ["s1", "s2"],
      tempahan: [tempahan(jam(7, 8), jam(7, 9))],
    });
    expect(hasil.baris.map((b) => b.minitTersedia)).toEqual([0, 0]);
    expect(hasil.baris[0]).toMatchObject({ minitDitempah: 60, peratus: null });
    expect(hasil.jumlah.peratus).toBeNull();
  });

  it("gives an empty list and a null total for no sumber", () => {
    const hasil = hitung({ ...asas, sumberIds: [] });
    expect(hasil.baris).toEqual([]);
    expect(hasil.jumlah).toEqual({ bil: 0, minitDitempah: 0, minitTersedia: 0, peratus: null });
  });

  it("returns null for dates that are not real or out of order, without throwing", () => {
    for (const [dari, hingga] of [
      ["2030-02-30", "2030-03-01"],
      ["2030-01-02", "2030-01-01"],
      ["abc", "2030-01-01"],
      ["2030-01-01", ""],
    ] as const) {
      expect(hitungPenggunaan({ ...asas, dari, hingga, sumberIds: [], tempahan: [] })).toBeNull();
    }
  });
});

describe("peratusPenggunaan", () => {
  it("rounds to one decimal and never divides by zero", () => {
    expect(peratusPenggunaan(1, 3)).toBe(33.3);
    expect(peratusPenggunaan(2, 3)).toBe(66.7);
    expect(peratusPenggunaan(5, 0)).toBeNull();
    expect(peratusPenggunaan(0, 0)).toBeNull();
    expect(peratusPenggunaan(0, 10)).toBe(0);
  });
});

describe("tempohLaporan", () => {
  // 2026-11-18 is a Wednesday.
  it("takes the 7 dates from the configured first weekday that contain the date", () => {
    expect(tempohLaporan("minggu", "2026-11-18", 1)).toEqual({ dari: "2026-11-16", hingga: "2026-11-22" });
    expect(tempohLaporan("minggu", "2026-11-18", 7)).toEqual({ dari: "2026-11-15", hingga: "2026-11-21" });
    expect(tempohLaporan("minggu", "2026-11-18", 3)).toEqual({ dari: "2026-11-18", hingga: "2026-11-24" });
    expect(tempohLaporan("minggu", "2026-11-22", 1)).toEqual({ dari: "2026-11-16", hingga: "2026-11-22" });
    expect(tempohLaporan("minggu", "2026-11-23", 1)).toEqual({ dari: "2026-11-23", hingga: "2026-11-29" });
  });

  it("takes a calendar month from its first to its last day", () => {
    expect(tempohLaporan("bulan", "2026-11-18", 1)).toEqual({ dari: "2026-11-01", hingga: "2026-11-30" });
    expect(tempohLaporan("bulan", "2026-12-31", 1)).toEqual({ dari: "2026-12-01", hingga: "2026-12-31" });
    expect(tempohLaporan("bulan", "2026-01-01", 1)).toEqual({ dari: "2026-01-01", hingga: "2026-01-31" });
  });

  it("crosses a year boundary in a week", () => {
    expect(tempohLaporan("minggu", "2027-01-01", 1)).toEqual({ dari: "2026-12-28", hingga: "2027-01-03" });
  });

  it.each(["", "abc", "2026-02-30", "2026-13-01", "2026-1-1", "1969-12-31", "3000-01-01", "+010000-01-01"])(
    "returns null for the date %j",
    (tarikh) => {
      expect(tempohLaporan("minggu", tarikh, 1)).toBeNull();
      expect(tempohLaporan("bulan", tarikh, 1)).toBeNull();
    },
  );

  it.each([0, 8, 1.5, Number.NaN])("returns null for the first weekday %s on a week", (mulaMinggu) => {
    expect(tempohLaporan("minggu", "2026-11-18", mulaMinggu)).toBeNull();
  });
});

describe("tempohSebelum and tempohSelepas", () => {
  it("move a week by 7 dates", () => {
    const t = { dari: "2026-11-16", hingga: "2026-11-22" };
    expect(tempohSebelum("minggu", t)).toEqual({ dari: "2026-11-09", hingga: "2026-11-15" });
    expect(tempohSelepas("minggu", t)).toEqual({ dari: "2026-11-23", hingga: "2026-11-29" });
  });

  it("move a month to the neighbouring calendar month, across a year", () => {
    expect(tempohSebelum("bulan", { dari: "2027-01-01", hingga: "2027-01-31" })).toEqual({
      dari: "2026-12-01",
      hingga: "2026-12-31",
    });
    expect(tempohSelepas("bulan", { dari: "2026-12-01", hingga: "2026-12-31" })).toEqual({
      dari: "2027-01-01",
      hingga: "2027-01-31",
    });
    expect(tempohSebelum("bulan", { dari: "2028-03-01", hingga: "2028-03-31" })).toEqual({
      dari: "2028-02-01",
      hingga: "2028-02-29",
    });
  });

  it("return null instead of leaving the accepted dates", () => {
    expect(tempohSebelum("bulan", { dari: "1970-01-01", hingga: "1970-01-31" })).toBeNull();
    expect(tempohSebelum("minggu", { dari: "1970-01-01", hingga: "1970-01-07" })).toBeNull();
    expect(tempohSelepas("bulan", { dari: "2999-12-01", hingga: "2999-12-31" })).toBeNull();
    expect(tempohSelepas("minggu", { dari: "2999-12-25", hingga: "2999-12-31" })).toBeNull();
    expect(tempohSelepas("minggu", { dari: "x", hingga: "y" })).toBeNull();
  });
});

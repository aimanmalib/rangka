import type { Tetapan } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { type ParamHad, semakHad } from "./had";
import { tempatanKeUtc } from "./waktu";

const hari = { buka: "08:00", tutup: "17:00" };
const waktuOperasi: Tetapan["waktuOperasi"] = {
  isn: hari,
  sel: hari,
  rab: hari,
  kha: hari,
  jum: hari,
  sab: null,
  aha: null,
};
// Settings of this test file only (not the app defaults).
const tetapan = { panjangSlotMinit: 30, panjangMaksMinit: 120, hariKeHadapan: 14 };
const zon = "Asia/Kuala_Lumpur";

// Monday 2030-06-17 09:00 local. The base request is 2030-06-19 (Wednesday) 10:00–11:00: within every limit.
const sekarang = new Date(Date.UTC(2030, 5, 17, 1, 0));

function permintaan(tarikh: string, dari: number, hingga: number, ganti: Partial<ParamHad> = {}): ParamHad {
  return {
    tarikh,
    zon,
    waktuOperasi,
    tetapan,
    mula: tempatanKeUtc(tarikh, dari, zon) ?? 0,
    tamat: tempatanKeUtc(tarikh, hingga, zon) ?? 0,
    mulaMinit: dari,
    tamatMinit: hingga,
    sekarang,
    ...ganti,
  };
}

const sah = (): ParamHad => permintaan("2030-06-19", 600, 660);

describe("semakHad", () => {
  it("accepts a request inside every limit", () => {
    expect(semakHad(sah())).toBeNull();
  });

  it("accepts a range of exactly the maximum length and one that ends exactly at tutup", () => {
    expect(semakHad(permintaan("2030-06-19", 600, 600 + tetapan.panjangMaksMinit))).toBeNull();
    expect(semakHad(permintaan("2030-06-19", 17 * 60 - 60, 17 * 60))).toBeNull();
  });

  it("rejects an impossible date", () => {
    expect(semakHad({ ...sah(), tarikh: "2030-02-31" })).toEqual({ kunci: "ralat.tempah.tarikhTidakSah" });
  });

  it("rejects an end that is not after the start", () => {
    expect(semakHad(permintaan("2030-06-19", 660, 600))).toEqual({ kunci: "ralat.tempah.julatSongsang" });
    expect(semakHad(permintaan("2030-06-19", 600, 600))).toEqual({ kunci: "ralat.tempah.julatSongsang" });
  });

  it("rejects a closed day", () => {
    // 2030-06-22 is a Saturday.
    expect(semakHad(permintaan("2030-06-22", 600, 660))).toEqual({ kunci: "ralat.tempah.hariTutup" });
  });

  it("rejects a range outside opening hours", () => {
    expect(semakHad(permintaan("2030-06-19", 7 * 60, 8 * 60))).toEqual({ kunci: "ralat.tempah.luarWaktuOperasi" });
    expect(semakHad(permintaan("2030-06-19", 16 * 60, 18 * 60))).toEqual({ kunci: "ralat.tempah.luarWaktuOperasi" });
  });

  it("rejects a start or end that is not on a slot boundary counted from buka", () => {
    expect(semakHad(permintaan("2030-06-19", 610, 660))).toEqual({ kunci: "ralat.tempah.sempadanSlot" });
    expect(semakHad(permintaan("2030-06-19", 600, 650))).toEqual({ kunci: "ralat.tempah.sempadanSlot" });
  });

  it("rejects a start in the past or at this very instant, and accepts one a minute later", () => {
    const tepat = permintaan("2030-06-17", 540, 570); // starts exactly at `sekarang`
    expect(semakHad(tepat)).toEqual({ kunci: "ralat.tempah.masaLepas" });
    expect(semakHad({ ...tepat, sekarang: new Date(tepat.mula - 60_000) })).toBeNull();
  });

  it("rejects a date beyond days-ahead and reports the limit from settings", () => {
    // Today in Kuala Lumpur is 2030-06-17; the last allowed date is today + hariKeHadapan = 2030-07-01 (Monday).
    expect(semakHad(permintaan("2030-07-01", 600, 660))).toBeNull();
    expect(semakHad(permintaan("2030-07-02", 600, 660))).toEqual({
      kunci: "ralat.tempah.hariKeHadapan",
      param: { had: tetapan.hariKeHadapan },
    });
  });

  it("rejects a range longer than the maximum and reports the limit from settings", () => {
    const hingga = 600 + tetapan.panjangMaksMinit + tetapan.panjangSlotMinit;
    expect(semakHad(permintaan("2030-06-19", 600, hingga))).toEqual({
      kunci: "ralat.tempah.panjangMaks",
      param: { had: tetapan.panjangMaksMinit },
    });
  });

  it("follows the settings it is given", () => {
    const ketat = { ...sah(), tetapan: { ...tetapan, panjangMaksMinit: tetapan.panjangSlotMinit } };
    expect(semakHad(ketat)).toEqual({ kunci: "ralat.tempah.panjangMaks", param: { had: tetapan.panjangSlotMinit } });
  });
});

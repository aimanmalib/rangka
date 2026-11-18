import { describe, expect, it } from "vitest";
import { keadaanBerkesan, tamatRancangan } from "./keadaan";

const mula = 1_700_000_000_000;
const panjangMinit = 45;
const tamat = mula + panjangMinit * 60_000;
const dibuka = { status: "dibuka", mula, panjangMinit } as const;

describe("tamatRancangan", () => {
  it("is mula + length in minutes", () => {
    expect(tamatRancangan({ mula, panjangMinit })).toBe(tamat);
  });
});

describe("keadaanBerkesan", () => {
  it("is open from mula up to the planned end", () => {
    expect(keadaanBerkesan(dibuka, mula)).toEqual({ jenis: "dibuka" });
    expect(keadaanBerkesan(dibuka, tamat - 1)).toEqual({ jenis: "dibuka" });
  });

  it("is closed with the reason tamat exactly at the planned end", () => {
    expect(keadaanBerkesan(dibuka, tamat)).toEqual({ jenis: "ditutup", sebab: "tamat" });
    expect(keadaanBerkesan(dibuka, tamat + 1)).toEqual({ jenis: "ditutup", sebab: "tamat" });
  });

  it("is belumMula when the clock is before mula", () => {
    expect(keadaanBerkesan(dibuka, mula - 1)).toEqual({ jenis: "ditutup", sebab: "belumMula" });
  });

  it("is manual when the stored status is closed, at any time", () => {
    const ditutup = { ...dibuka, status: "ditutup" } as const;
    for (const t of [mula - 1, mula, tamat - 1, tamat, tamat + 1]) {
      expect(keadaanBerkesan(ditutup, t)).toEqual({ jenis: "ditutup", sebab: "manual" });
    }
  });
});

import { hariMinggu } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { kunciHari, waktuHariIni } from "./hariIni";

// Fixture sendiri; bukan waktu operasi pemilik. / Own fixture, not an owner's hours.
const slot = { buka: "09:00", tutup: "10:00" };
const waktu = {
  isn: slot,
  sel: null,
  rab: slot,
  kha: slot,
  jum: slot,
  sab: slot,
  aha: slot,
};

// 2026-11-16 is a Monday (UTC). 20:00Z is already Tuesday 04:00 at UTC+8.
const isninUtc = new Date("2026-11-16T20:00:00Z");

describe("kunciHari", () => {
  it("returns a key from hariMinggu", () => {
    expect(hariMinggu).toContain(kunciHari(isninUtc, "UTC"));
  });
  it("uses the given time zone, not the server's", () => {
    expect(kunciHari(isninUtc, "UTC")).toBe("isn");
    expect(kunciHari(isninUtc, "Asia/Kuala_Lumpur")).toBe("sel");
    expect(kunciHari(isninUtc, "America/Los_Angeles")).toBe("isn");
  });
  it("maps every day of a week to a distinct key, Monday first and Sunday last", () => {
    const kunci = [16, 17, 18, 19, 20, 21, 22].map((d) => kunciHari(new Date(`2026-11-${d}T12:00:00Z`), "UTC"));
    expect(kunci).toEqual([...hariMinggu]);
  });
});

describe("waktuHariIni", () => {
  it("returns the slot of the day in the org zone", () => {
    expect(waktuHariIni(waktu, "UTC", isninUtc)).toEqual({ hari: "isn", slot });
  });
  it("returns slot null for a closed day", () => {
    expect(waktuHariIni(waktu, "Asia/Kuala_Lumpur", isninUtc)).toEqual({ hari: "sel", slot: null });
  });
});

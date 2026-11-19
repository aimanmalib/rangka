import { describe, expect, it } from "vitest";
import { bentukSaya, jumlahJikaDipotong, type PilihanSaya } from "./saya";

const JENIS = [{ kunci: "k1", label: { ms: "Satu", en: "One" } }];
const PILIHAN: PilihanSaya = { locale: "en", zonMasa: "Asia/Kuala_Lumpur", jenisSesi: JENIS, slugPautan: null };
const MULA = Date.UTC(2030, 0, 1, 0, 30);
const PADA = Date.UTC(2030, 0, 1, 0, 45);

describe("bentukSaya", () => {
  it("formats the start and the check-in in the organisation zone, not UTC", () => {
    const r = bentukSaya(
      { sesiId: "s1", tajuk: "T", jenis: "k1", mula: MULA, status: "lewat", pada: PADA, manual: true },
      PILIHAN,
    );
    expect(r.mula).toContain("8:30");
    expect(r.masa).toContain("8:45");
    expect(r.masaIso).toBe(new Date(PADA).toISOString());
    expect(r).toMatchObject({ id: "s1", jenis: "One", status: "lewat", manual: true, pautan: null });
  });

  it("has no time for tidakHadir and never a manual flag", () => {
    const r = bentukSaya(
      { sesiId: "s1", tajuk: "T", jenis: "k1", mula: MULA, status: "tidakHadir", pada: null, manual: true },
      PILIHAN,
    );
    expect(r).toMatchObject({ masa: null, masaIso: null, manual: false });
  });

  it("links the title only when a slug is given, with both parts encoded", () => {
    const baris = {
      sesiId: "a b",
      tajuk: "T",
      jenis: "k1",
      mula: MULA,
      status: "hadir",
      pada: PADA,
      manual: false,
    } as const;
    expect(bentukSaya(baris, { ...PILIHAN, slugPautan: "sk-x" }).pautan).toBe("/o/sk-x/sesi/a%20b");
    expect(bentukSaya(baris, PILIHAN).pautan).toBeNull();
  });

  it("shows the key of a type that is no longer in the settings", () => {
    const r = bentukSaya(
      { sesiId: "s1", tajuk: "T", jenis: "lama", mula: MULA, status: "hadir", pada: PADA, manual: false },
      PILIHAN,
    );
    expect(r.jenis).toBe("lama");
  });
});

describe("jumlahJikaDipotong", () => {
  it("returns the total only when the list is shorter than it", () => {
    expect(jumlahJikaDipotong(3, { hadir: 2, lewat: 1, tidakHadir: 2 })).toBe(5);
    expect(jumlahJikaDipotong(5, { hadir: 2, lewat: 1, tidakHadir: 2 })).toBeNull();
    expect(jumlahJikaDipotong(0, { hadir: 0, lewat: 0, tidakHadir: 0 })).toBeNull();
  });
});

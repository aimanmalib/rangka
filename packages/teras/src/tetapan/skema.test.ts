import { describe, expect, it } from "vitest";
import { tetapanSah } from "../ujian/fixture";
import { skemaTetapan, tetapanLalai } from "./skema";

// ---------------------------------------------------------------------------
// Tests — defaults file and valid inputs
// ---------------------------------------------------------------------------

describe("tetapanLalai", () => {
  it("lalai.json berjaya diparse melalui skema", () => {
    expect(tetapanLalai).toBeDefined();
    expect(typeof tetapanLalai.nama).toBe("string");
    expect(tetapanLalai.nama.length).toBeGreaterThan(0);
    expect(typeof tetapanLalai.warna).toBe("string");
    expect(tetapanLalai.warna).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(typeof tetapanLalai.zonMasa).toBe("string");
  });
});

describe("skemaTetapan — input sah", () => {
  it("menerima input tetapan yang lengkap dan sah", () => {
    expect(skemaTetapan.safeParse(tetapanSah).success).toBe(true);
  });

  it("menerima logo bermula dengan /", () => {
    expect(skemaTetapan.safeParse({ ...tetapanSah, logo: "/uploads/logo.png" }).success).toBe(true);
  });

  it("menerima logo URL https", () => {
    expect(skemaTetapan.safeParse({ ...tetapanSah, logo: "https://cdn.example.com/logo.png" }).success).toBe(true);
  });

  it("menerima logo kosong", () => {
    expect(skemaTetapan.safeParse({ ...tetapanSah, logo: "" }).success).toBe(true);
  });

  it("menerima semua hari dibuka", () => {
    const hasil = skemaTetapan.safeParse({
      ...tetapanSah,
      waktuOperasi: {
        isn: { buka: "07:00", tutup: "18:00" },
        sel: { buka: "07:00", tutup: "18:00" },
        rab: { buka: "07:00", tutup: "18:00" },
        kha: { buka: "07:00", tutup: "18:00" },
        jum: { buka: "07:00", tutup: "18:00" },
        sab: { buka: "08:00", tutup: "13:00" },
        aha: { buka: "09:00", tutup: "12:00" },
      },
    });
    expect(hasil.success).toBe(true);
  });

  it("menerima waktu sempadan atas 23:59", () => {
    const hasil = skemaTetapan.safeParse({
      ...tetapanSah,
      waktuOperasi: { ...tetapanSah.waktuOperasi, isn: { buka: "00:00", tutup: "23:59" } },
    });
    expect(hasil.success).toBe(true);
  });

  it("menerima UTC sebagai zon masa", () => {
    expect(skemaTetapan.safeParse({ ...tetapanSah, zonMasa: "UTC" }).success).toBe(true);
  });

  it("menerima hex huruf besar", () => {
    expect(skemaTetapan.safeParse({ ...tetapanSah, warna: "#AABBCC" }).success).toBe(true);
  });

  it("menerima nama tepat 80 aksara (sempadan atas)", () => {
    expect(skemaTetapan.safeParse({ ...tetapanSah, nama: "a".repeat(80) }).success).toBe(true);
  });

  it("menerima subtajuk kosong", () => {
    expect(skemaTetapan.safeParse({ ...tetapanSah, subtajuk: { ms: "", en: "" } }).success).toBe(true);
  });
});

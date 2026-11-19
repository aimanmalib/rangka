import { describe, expect, it } from "vitest";
import type { Keadaan } from "./keadaan";
import {
  bentukBaris,
  formatMula,
  type InputBaris,
  kunciKeadaan,
  kunciTeksKeadaan,
  labelJenis,
  laluanBaris,
} from "./senarai";
import { urlDaftarMasuk } from "./urlDaftar";

const jenisSesi = [
  { kunci: "satu", label: { ms: "Satu BM", en: "One EN" } },
  { kunci: "dua", label: { ms: "Dua BM", en: "Two EN" } },
];
const buka: Keadaan = { jenis: "dibuka" };
const tutup: Keadaan = { jenis: "ditutup", sebab: "manual" };
const belum: Keadaan = { jenis: "ditutup", sebab: "belumMula" };

const baris = (id: string, keadaan: Keadaan, bil = 3, jenis = "satu", pembuka = "pembuka"): InputBaris => ({
  id,
  tajuk: `Tajuk ${id}`,
  jenis,
  mula: Date.UTC(2030, 0, 1, 0, 30),
  pembuka_id: pembuka,
  keadaan,
  bilJangkaan: bil,
});

describe("labelJenis", () => {
  it("gives the label in the locale", () => {
    expect(labelJenis(jenisSesi, "satu", "ms")).toBe("Satu BM");
    expect(labelJenis(jenisSesi, "dua", "en")).toBe("Two EN");
  });

  it("shows the key itself for a type no longer in the settings", () => {
    expect(labelJenis(jenisSesi, "lama", "ms")).toBe("lama");
    expect(labelJenis([], "lama", "en")).toBe("lama");
  });
});

describe("kunciKeadaan", () => {
  it("maps the effective state to one of three texts, each with its own message key", () => {
    expect(kunciKeadaan(buka)).toBe("dibuka");
    expect(kunciKeadaan(belum)).toBe("belumMula");
    expect(kunciKeadaan(tutup)).toBe("ditutup");
    expect(kunciKeadaan({ jenis: "ditutup", sebab: "tamat" })).toBe("ditutup");
    expect(new Set(Object.values(kunciTeksKeadaan)).size).toBe(3);
  });
});

describe("formatMula", () => {
  it("reads the local time of the given zone, not of the device", () => {
    const t = Date.UTC(2030, 0, 1, 0, 30);
    const utc = formatMula(t, "en", "UTC");
    const kl = formatMula(t, "en", "Asia/Kuala_Lumpur");
    expect(kl).not.toBe(utc);
    expect(utc).toMatch(/12:30/);
    expect(kl).toMatch(/8:30/);
  });
});

describe("bentukBaris", () => {
  const asas = { jenisSesi, locale: "ms", zonMasa: "UTC", penggunaId: "saya" };
  const kiraan = new Map([["a", { x: 2, tambahan: 4 }]]);
  const semua = [baris("a", buka), baris("b", tutup), baris("c", belum, 0, "lama")];

  it.each(["pentadbir", "staf"] as const)(
    "%s sees every row given with x of y, extras apart and not added to y",
    (peranan) => {
      const hasil = bentukBaris(semua, { ...asas, peranan, kiraan });
      expect(hasil.map((b) => b.id)).toEqual(["a", "b", "c"]);
      expect(hasil[0]?.kiraan).toEqual({ x: 2, y: 3, tambahan: 4 });
      expect(hasil[1]?.kiraan).toEqual({ x: 0, y: 3, tambahan: 0 });
      expect(hasil.map((b) => b.keadaan)).toEqual(["dibuka", "ditutup", "belumMula"]);
      expect(hasil[2]?.jenis).toBe("lama");
      expect(hasil[0]?.jenis).toBe("Satu BM");
    },
  );

  it("a pengguna row holds no counts (the service already left out the closed sesi)", () => {
    const hasil = bentukBaris([baris("a", buka)], { ...asas, peranan: "pengguna", kiraan });
    expect(hasil.map((b) => b.id)).toEqual(["a"]);
    const satu = hasil[0] as unknown as Record<string, unknown>;
    expect("kiraan" in satu).toBe(false);
    expect(Object.keys(satu).sort()).toEqual(["id", "jenis", "keadaan", "mula", "pautan", "tajuk"]);
  });

  it("a role that may see the list links every title to the attendance page, whoever opened the sesi; a pengguna to check-in", () => {
    const milik = baris("m", buka, 3, "satu", "saya");
    const lain = baris("l", buka, 3, "satu", "orang-lain");
    const pautan = (peranan: "pentadbir" | "staf" | "pengguna") =>
      bentukBaris([milik, lain], { ...asas, peranan, kiraan }).map((b) => b.pautan);
    expect(pautan("pentadbir")).toEqual(["kehadiran", "kehadiran"]);
    expect(pautan("staf")).toEqual(["kehadiran", "kehadiran"]);
    expect(pautan("pengguna")).toEqual(["daftar", "daftar"]);
  });

  it("an empty list stays empty for every role", () => {
    for (const peranan of ["pentadbir", "staf", "pengguna"] as const) {
      expect(bentukBaris([], { ...asas, peranan, kiraan })).toEqual([]);
    }
  });
});

describe("laluanBaris", () => {
  const baris3 = [
    { id: "a b", keadaan: "dibuka" },
    { id: "b", keadaan: "belumMula" },
    { id: "c", keadaan: "ditutup" },
  ] as const;

  it("the attendance link exists for every state, closed included", () => {
    expect(baris3.map((b) => laluanBaris(b, "sk-x", "kehadiran"))).toEqual([
      "/o/sk-x/sesi/a%20b",
      "/o/sk-x/sesi/b",
      "/o/sk-x/sesi/c",
    ]);
  });

  it("staf rows link to the projector page unless the sesi is closed", () => {
    expect(baris3.map((b) => laluanBaris(b, "sk-x", "paparan"))).toEqual([
      "/o/sk-x/sesi/a%20b/paparan",
      "/o/sk-x/sesi/b/paparan",
      null,
    ]);
  });

  it("pengguna rows link to the check-in page only when the sesi is open and has started", () => {
    expect(baris3.map((b) => laluanBaris(b, "sk-x", "daftar"))).toEqual(["/o/sk-x/hadir/a%20b", null, null]);
  });

  it("the check-in link is the path of the QR target, with no query and no kod", () => {
    const alamat = new URL(urlDaftarMasuk("https://contoh.test", "sk-x", "abc-1"));
    expect(laluanBaris({ id: "abc-1", keadaan: "dibuka" }, "sk-x", "daftar")).toBe(alamat.pathname);
    expect(alamat.search).toBe("");
  });
});

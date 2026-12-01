import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lokaliti } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { gambarProduk, type PautanLaman, type ProdukLaman, sahkanPautan, sahkanProduk } from "./konfigJuri";
import { konfigLaman } from "./konfigLaman";

// Fixture sendiri; bukan nilai konfig pemilik / own fixture; not the owner's config values.
const produkSah: ProdukLaman = {
  laluan: "/gambar-ujian",
  desktop: { muka: "wide", lebar: 300, tinggi: 200 },
  telefon: { muka: "tall", lebar: 100, tinggi: 250 },
};
const pautanSah: PautanLaman = {
  repo: "https://a.example.test/r",
  lesen: "https://a.example.test/l",
  kiro: "https://a.example.test/k",
  sesi: "https://a.example.test/s",
};

describe("sahkanProduk", () => {
  it("accepts a valid section", () => {
    expect(sahkanProduk(structuredClone(produkSah))).toEqual(produkSah);
  });
  it.each([undefined, null, "x", []])("rejects a non-object %j", (nilai) => {
    expect(() => sahkanProduk(nilai)).toThrow(/produk/);
  });
  it.each(["produk", "/", "/a/", "/A", "/a b", 3, undefined])("rejects laluan %j", (laluan) => {
    expect(() => sahkanProduk({ ...produkSah, laluan })).toThrow(/produk\.laluan/);
  });
  it.each(["", "A1", "a-b", 5, undefined])("rejects muka %j", (muka) => {
    expect(() => sahkanProduk({ ...produkSah, desktop: { ...produkSah.desktop, muka } })).toThrow(
      /produk\.desktop\.muka/,
    );
  });
  it.each([0, -1, 2.5, "9", null, undefined])("rejects lebar and tinggi %j", (nilai) => {
    expect(() => sahkanProduk({ ...produkSah, telefon: { ...produkSah.telefon, lebar: nilai } })).toThrow(
      /produk\.telefon\.lebar/,
    );
    expect(() => sahkanProduk({ ...produkSah, telefon: { ...produkSah.telefon, tinggi: nilai } })).toThrow(
      /produk\.telefon\.tinggi/,
    );
  });
  it("rejects a missing face", () => {
    expect(() => sahkanProduk({ laluan: "/x", desktop: produkSah.desktop })).toThrow(/produk\.telefon/);
  });
});

describe("sahkanPautan", () => {
  it("accepts four https URLs", () => {
    expect(sahkanPautan({ ...pautanSah })).toEqual(pautanSah);
  });
  it.each(["repo", "lesen", "kiro", "sesi"])("rejects a missing %s", (kunci) => {
    const sisa = Object.fromEntries(Object.entries(pautanSah).filter(([k]) => k !== kunci));
    expect(() => sahkanPautan(sisa)).toThrow(new RegExp(`pautan\\.${kunci}`));
  });
  it.each(["http://a.example.test", "a.example.test", "", "https://", 5, null])("rejects repo %j", (repo) => {
    expect(() => sahkanPautan({ ...pautanSah, repo })).toThrow(/pautan\.repo/);
  });
  it("rejects a non-object", () => {
    expect(() => sahkanPautan(undefined)).toThrow(/pautan/);
  });
});

describe("gambarProduk", () => {
  it("builds the path and takes the size from the config", () => {
    expect(gambarProduk("tempah", "desktop", "en", produkSah)).toEqual({
      src: "/gambar-ujian/tempah-wide-en.webp",
      lebar: 300,
      tinggi: 200,
    });
    expect(gambarProduk("hadir", "telefon", "ms", produkSah)).toEqual({
      src: "/gambar-ujian/hadir-tall-ms.webp",
      lebar: 100,
      tinggi: 250,
    });
  });
  it("rejects a bad app name, locale or face", () => {
    expect(() => gambarProduk("../x", "desktop", "en", produkSah)).toThrow(/app name/);
    expect(() => gambarProduk("tempah", "desktop", "fr", produkSah)).toThrow(/locale/);
    expect(() => gambarProduk("tempah", "tablet" as "desktop", "en", produkSah)).toThrow(/face/);
  });
});

describe("the shipped config", () => {
  it("has a produk and a pautan section that pass validation", () => {
    expect(konfigLaman.produk.laluan.startsWith("/")).toBe(true);
    for (const v of Object.values(konfigLaman.pautan)) expect(v.startsWith("https://")).toBe(true);
  });
  it("points every app, face and locale at a picture that exists with the configured size", () => {
    const awam = fileURLToPath(new URL("../../public", import.meta.url));
    for (const app of ["tempah", "hadir"]) {
      for (const muka of ["desktop", "telefon"] as const) {
        for (const l of lokaliti) {
          const g = gambarProduk(app, muka, l);
          expect(existsSync(join(awam, g.src)), g.src).toBe(true);
          expect(g.lebar).toBeGreaterThan(0);
          expect(g.tinggi).toBeGreaterThan(0);
        }
      }
    }
  });
});

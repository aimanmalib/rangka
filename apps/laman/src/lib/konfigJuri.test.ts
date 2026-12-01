import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lokaliti } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import {
  gambarProduk,
  gambarProdukTanpa,
  type PautanLaman,
  type ProdukLaman,
  pautanResit,
  sahkanPautan,
  sahkanProduk,
  sahkanResit,
} from "./konfigJuri";
import { konfigLaman } from "./konfigLaman";

// Fixture sendiri; bukan nilai konfig pemilik / own fixture; not the owner's config values.
const produkSah: ProdukLaman = {
  laluan: "/gambar-ujian",
  akhiranTanpa: "-off",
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
    expect(() => sahkanProduk({ laluan: "/x", akhiranTanpa: "-a", desktop: produkSah.desktop })).toThrow(
      /produk\.telefon/,
    );
  });
  it.each(["", "off", "-", "-A", "--a", "-a-", "-a b", 3, undefined])("rejects akhiranTanpa %j", (akhiranTanpa) => {
    expect(() => sahkanProduk({ ...produkSah, akhiranTanpa })).toThrow(/produk\.akhiranTanpa/);
  });
});

describe("sahkanResit", () => {
  const sah = [
    { kunci: "a", sumber: "docs/x/" },
    { kunci: "b", sumber: "docs/y.tsv" },
  ];
  it("accepts a list and keeps its order", () => {
    expect(sahkanResit(structuredClone(sah))).toEqual(sah);
  });
  it.each([undefined, null, "x", {}, []])("rejects a non-list or empty list %j", (nilai) => {
    expect(() => sahkanResit(nilai)).toThrow(/resit/);
  });
  it("rejects a bad entry and names its index", () => {
    expect(() => sahkanResit([sah[0], null])).toThrow(/resit\[1\]/);
    expect(() => sahkanResit([{ kunci: "1a", sumber: "x" }])).toThrow(/resit\[0\]\.kunci/);
    expect(() => sahkanResit([sah[0], { kunci: "a", sumber: "z" }])).toThrow(/duplicated/);
  });
  it.each([undefined, 3, "", "/abs/path", "a//b", "../up", "a/../b", "./a", "a b", "https://x.example.test/a"])(
    "rejects sumber %j",
    (sumber) => {
      expect(() => sahkanResit([{ kunci: "a", sumber }])).toThrow(/resit\[0\]\.sumber/);
    },
  );
});

describe("pautanResit", () => {
  it("uses tree for a folder (trailing slash) and blob for a file", () => {
    expect(pautanResit("https://a.example.test/r", "docs/x/")).toBe("https://a.example.test/r/tree/main/docs/x/");
    expect(pautanResit("https://a.example.test/r", "docs/y.tsv")).toBe("https://a.example.test/r/blob/main/docs/y.tsv");
  });
  it("does not double the slash after the repo URL", () => {
    expect(pautanResit("https://a.example.test/r/", "f.json")).toBe("https://a.example.test/r/blob/main/f.json");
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

describe("gambarProdukTanpa", () => {
  it("builds the X-ray-off path from the configured suffix, with the same size as the X-ray-on picture", () => {
    expect(gambarProdukTanpa("tempah", "desktop", "en", produkSah)).toEqual({
      src: "/gambar-ujian/tempah-wide-en-off.webp",
      lebar: 300,
      tinggi: 200,
    });
    const hidup = gambarProduk("hadir", "telefon", "ms", produkSah);
    const mati = gambarProdukTanpa("hadir", "telefon", "ms", produkSah);
    expect(mati.src).toBe("/gambar-ujian/hadir-tall-ms-off.webp");
    expect([mati.lebar, mati.tinggi]).toEqual([hidup.lebar, hidup.tinggi]);
  });
  it("rejects a bad app name, locale or face", () => {
    expect(() => gambarProdukTanpa("../x", "desktop", "en", produkSah)).toThrow(/app name/);
    expect(() => gambarProdukTanpa("tempah", "desktop", "fr", produkSah)).toThrow(/locale/);
    expect(() => gambarProdukTanpa("tempah", "tablet" as "desktop", "en", produkSah)).toThrow(/face/);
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
          const mati = gambarProdukTanpa(app, muka, l);
          expect(existsSync(join(awam, g.src)), g.src).toBe(true);
          expect(existsSync(join(awam, mati.src)), mati.src).toBe(true);
          expect([mati.lebar, mati.tinggi]).toEqual([g.lebar, g.tinggi]);
          expect(g.lebar).toBeGreaterThan(0);
          expect(g.tinggi).toBeGreaterThan(0);
        }
      }
    }
  });
});

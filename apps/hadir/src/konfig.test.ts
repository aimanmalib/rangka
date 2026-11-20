import { readFileSync } from "node:fs";
import { semakPortLalaiAuth } from "@rangka/aplikasi/ujian";
import { lokaliti } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { kunciPerlu } from "./domain/navigasi";
import {
  hadTetapanHadir,
  konfig,
  muatNavigasi,
  tetapanAuth,
  tetapanBorang,
  tetapanDaftar,
  tetapanHadirLalai,
  tetapanNavigasi,
  tetapanPaparan,
  tetapanQr,
} from "./konfig";
import { binaSkemaTetapanHadir, skemaHadTetapanHadir } from "./tetapan/skema";

describe("konfig Hadir", () => {
  it("memuat konfig.json dan lokaliti ms dan en sahaja", () => {
    expect([...lokaliti].sort()).toEqual(["en", "ms"]);
  });

  it("lokaliti lalai ialah salah satu lokaliti yang disokong", () => {
    expect(lokaliti).toContain(konfig.lokaliti.lalai);
  });

  it("ada nama aplikasi slug dan keterangan PWA untuk setiap lokaliti", () => {
    expect(konfig.nama).toMatch(/^[a-z][a-z0-9-]{1,39}$/);
    for (const l of lokaliti) expect(konfig.pwa.keterangan[l]?.length).toBeGreaterThan(0);
  });

  it("default auth URL uses the port of the dev script", () => {
    semakPortLalaiAuth(new URL("../package.json", import.meta.url), tetapanAuth.urlAsasLalai);
  });

  it("parses the Hadir defaults against the config bounds", () => {
    expect(binaSkemaTetapanHadir(hadTetapanHadir).safeParse(tetapanHadirLalai).success).toBe(true);
    expect(skemaHadTetapanHadir.safeParse(konfig.tetapan.hadirHad).success).toBe(true);
  });

  it("reads the form limits from the config", () => {
    expect(Number.isInteger(tetapanBorang.panjangTajukMaks)).toBe(true);
    expect(tetapanBorang.panjangTajukMaks).toBeGreaterThan(0);
  });

  it("reads the QR block from the config through the shared schema", () => {
    expect(tetapanQr.zonSenyap).toBeGreaterThanOrEqual(4);
    expect(["L", "M", "Q", "H"]).toContain(tetapanQr.ecc);
  });

  it("reads the projector redraw interval from the config", () => {
    expect(Number.isInteger(tetapanPaparan.segarMs)).toBe(true);
    expect(tetapanPaparan.segarMs).toBeGreaterThan(0);
  });

  it("reads the lockout countdown interval of the check-in form from the config", () => {
    expect(Number.isInteger(tetapanDaftar.segarKunciMs)).toBe(true);
    expect(tetapanDaftar.segarKunciMs).toBeGreaterThan(0);
  });

  it("keeps every code of the maximum length inside the range of randomInt", () => {
    expect(10 ** hadTetapanHadir.panjangKod.maks).toBeLessThanOrEqual(2 ** 48);
  });

  it("gives each default type a slug key and labels in both languages", () => {
    for (const j of tetapanHadirLalai.jenisSesi) {
      expect(j.kunci).toMatch(/^[a-z0-9-]+$/);
      for (const l of lokaliti) expect(j.label[l].trim().length).toBeGreaterThan(0);
    }
  });
});

describe("navigasi Hadir", () => {
  const sah = { kunci: "satu", laluan: "", ikon: "kalendar" };

  it("the shipped list is non-empty, keeps its order, and names only permissions the table defines", () => {
    const kunci = tetapanNavigasi.map((i) => i.kunci);
    const fail = konfig as unknown as { tetapan: { navigasi: { kunci: string }[] } };
    expect(kunci).toEqual(fail.tetapan.navigasi.map((i) => i.kunci));
    expect(kunci.length).toBeGreaterThan(0);
    for (const i of tetapanNavigasi) if (i.perlu !== undefined) expect(kunciPerlu).toContain(i.perlu);
  });

  it("every item has its label under hadir.nav in both message files", () => {
    for (const l of lokaliti) {
      const mesej = JSON.parse(readFileSync(new URL(`../mesej/${l}.json`, import.meta.url), "utf8")) as {
        hadir: { nav: Record<string, unknown> };
      };
      for (const i of tetapanNavigasi) {
        expect(typeof mesej.hadir.nav[i.kunci], `${l}: hadir.nav.${i.kunci}`).toBe("string");
      }
      expect(typeof mesej.hadir.nav.label, `${l}: hadir.nav.label`).toBe("string");
    }
  });

  it.each([
    ["not an array", undefined],
    ["an empty list", []],
    ["a bad key", [{ ...sah, kunci: "1 salah" }]],
    ["a bad path", [{ ...sah, laluan: "saya" }]],
    ["an unknown icon", [{ ...sah, ikon: "tiada" }]],
    ["a permission nobody defined", [{ ...sah, perlu: "urusSemua" }]],
    ["a duplicate key", [sah, { ...sah, laluan: "/lain" }]],
    ["a duplicate path", [sah, { ...sah, kunci: "dua" }]],
  ])("rejects %s and names the field", (_nama, nilai) => {
    expect(() => muatNavigasi(nilai)).toThrow(/tetapan\.navigasi/);
  });
});

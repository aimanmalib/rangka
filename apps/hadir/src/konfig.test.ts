import { semakPortLalaiAuth } from "@rangka/aplikasi/ujian";
import { lokaliti } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { hadTetapanHadir, konfig, tetapanAuth, tetapanBorang, tetapanHadirLalai } from "./konfig";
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

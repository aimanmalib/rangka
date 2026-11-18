import { semakPortLalaiAuth } from "@rangka/aplikasi/ujian";
import { lokaliti } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { konfig, tetapanAuth } from "./konfig";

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
});

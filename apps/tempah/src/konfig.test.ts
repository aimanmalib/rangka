// Tests for the auth block of konfig.json: a missing or malformed base URL must fail loudly,
// and the shipped default must point at this app's dev port (package.json).

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  muatNavigasi,
  muatTetapanAuth,
  muatTetapanLaporan,
  muatTetapanQr,
  tetapanAuth,
  tetapanLaporan,
  tetapanNavigasi,
  tetapanQr,
} from "./konfig";

describe("muatNavigasi", () => {
  const sah = { kunci: "satu", laluan: "", ikon: "kalendar" };

  it("accepts a valid list and keeps its order", () => {
    const hasil = muatNavigasi([sah, { kunci: "dua", laluan: "/dua", ikon: "semak", perlu: "urusSemua" }]);
    expect(hasil.map((i) => i.kunci)).toEqual(["satu", "dua"]);
    expect(hasil[1]?.perlu).toBe("urusSemua");
  });

  it.each([
    ["not an array", undefined],
    ["an empty list", []],
    ["a bad key", [{ ...sah, kunci: "1 salah" }]],
    ["a bad path", [{ ...sah, laluan: "tetapan" }]],
    ["an unknown icon", [{ ...sah, ikon: "tiada" }]],
    ["an unknown permission", [{ ...sah, perlu: "tiada" }]],
    ["a duplicate key", [sah, { ...sah, laluan: "/lain" }]],
    ["a duplicate path", [sah, { ...sah, kunci: "dua" }]],
  ])("rejects %s", (_nama, nilai) => {
    expect(() => muatNavigasi(nilai)).toThrow(/tetapan\.navigasi/);
  });

  it("the shipped list passes the schema", () => {
    expect(tetapanNavigasi.length).toBeGreaterThan(0);
  });
});

describe("muatTetapanLaporan", () => {
  const sah = { mulaMinggu: 1, tempohLalai: "minggu" };

  it("accepts every ISO weekday and every period kind", () => {
    for (const mulaMinggu of [1, 2, 3, 4, 5, 6, 7]) {
      expect(muatTetapanLaporan({ ...sah, mulaMinggu }).mulaMinggu).toBe(mulaMinggu);
    }
    for (const tempohLalai of ["minggu", "bulan"]) {
      expect(muatTetapanLaporan({ ...sah, tempohLalai }).tempohLalai).toBe(tempohLalai);
    }
  });

  it.each([
    ["a missing block", undefined, /tetapan\.laporan/],
    ["weekday 0", { ...sah, mulaMinggu: 0 }, /mulaMinggu/],
    ["weekday 8", { ...sah, mulaMinggu: 8 }, /mulaMinggu/],
    ["a fractional weekday", { ...sah, mulaMinggu: 1.5 }, /mulaMinggu/],
    ["a string weekday", { ...sah, mulaMinggu: "1" }, /mulaMinggu/],
    ["an unknown period", { ...sah, tempohLalai: "tahun" }, /tempohLalai/],
    ["a missing period", { mulaMinggu: 1 }, /tempohLalai/],
  ])("rejects %s", (_nama, nilai, corak) => {
    expect(() => muatTetapanLaporan(nilai)).toThrow(corak);
  });

  it("the shipped block passes the schema", () => {
    expect(tetapanLaporan.mulaMinggu).toBeGreaterThanOrEqual(1);
  });
});

describe("muatTetapanQr", () => {
  const sah = { ecc: "M", zonSenyap: 4 };

  it("accepts every error correction level", () => {
    for (const ecc of ["L", "M", "Q", "H"]) expect(muatTetapanQr({ ...sah, ecc }).ecc).toBe(ecc);
  });

  it.each([
    ["a missing block", undefined, /tetapan\.qr/],
    ["an unknown level", { ...sah, ecc: "X" }, /ecc/],
    ["a lower-case level", { ...sah, ecc: "m" }, /ecc/],
    ["a quiet zone under 4", { ...sah, zonSenyap: 3 }, /zonSenyap/],
    ["a huge quiet zone", { ...sah, zonSenyap: 99 }, /zonSenyap/],
    ["a fractional quiet zone", { ...sah, zonSenyap: 4.5 }, /zonSenyap/],
    ["a string quiet zone", { ...sah, zonSenyap: "4" }, /zonSenyap/],
    ["a missing level", { zonSenyap: 4 }, /ecc/],
  ])("rejects %s", (_nama, nilai, corak) => {
    expect(() => muatTetapanQr(nilai)).toThrow(corak);
  });

  it("the shipped block passes the schema", () => {
    expect(tetapanQr.zonSenyap).toBeGreaterThanOrEqual(4);
  });
});

describe("muatTetapanAuth", () => {
  it("rejects a missing block or a missing key", () => {
    expect(() => muatTetapanAuth(undefined)).toThrow(/tetapan\.auth/);
    expect(() => muatTetapanAuth({})).toThrow(/urlAsasLalai/);
  });

  it.each(["", "localhost:3101", "ftp://host", "not a url", "http://localhost:3101/jalan", "http://", 42, null])(
    "rejects %j",
    (nilai) => {
      expect(() => muatTetapanAuth({ urlAsasLalai: nilai })).toThrow(/urlAsasLalai/);
    },
  );

  it.each(["http://localhost:3101", "https://tempah.contoh.invalid"])("accepts %s", (nilai) => {
    expect(muatTetapanAuth({ urlAsasLalai: nilai }).urlAsasLalai).toBe(nilai);
  });
});

describe("konfig.json", () => {
  it("default auth URL uses the port of the dev script", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      scripts: { dev: string };
    };
    const port = /-p (\d+)/.exec(pkg.scripts.dev)?.[1];
    expect(port).toBeDefined();
    expect(new URL(tetapanAuth.urlAsasLalai).port).toBe(port);
  });
});

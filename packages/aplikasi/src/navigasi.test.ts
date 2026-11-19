import { describe, expect, it } from "vitest";
import { muatNavigasiKonfig, saringNavigasi } from "./navigasi";

const sah = { kunci: "satu", laluan: "", ikon: "kalendar" };

describe("muatNavigasiKonfig", () => {
  it("keeps the order and the permission of each item", () => {
    const hasil = muatNavigasiKonfig([sah, { kunci: "dua", laluan: "/dua", ikon: "semak", perlu: "urus" }], ["urus"]);
    expect(hasil.map((i) => i.kunci)).toEqual(["satu", "dua"]);
    expect(hasil[1]?.perlu).toBe("urus");
  });

  it("works with no permission names at all", () => {
    expect(muatNavigasiKonfig([sah], [])).toHaveLength(1);
    expect(() => muatNavigasiKonfig([{ ...sah, perlu: "urus" }], [])).toThrow(/perlu/);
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
  ])("rejects %s with the field named", (_nama, nilai) => {
    expect(() => muatNavigasiKonfig(nilai, ["urus"])).toThrow(/konfig\.json: tetapan\.navigasi/);
  });
});

describe("saringNavigasi", () => {
  const item = [
    { kunci: "a", perlu: undefined },
    { kunci: "b", perlu: "x" as const },
    { kunci: "c", perlu: "y" as const },
  ];

  it("keeps an item without a requirement for everyone", () => {
    expect(saringNavigasi(item, { x: false, y: false }).map((i) => i.kunci)).toEqual(["a"]);
  });

  it("drops an item whose permission is false and keeps the order", () => {
    expect(saringNavigasi(item, { x: false, y: true }).map((i) => i.kunci)).toEqual(["a", "c"]);
    expect(saringNavigasi(item, { x: true, y: true }).map((i) => i.kunci)).toEqual(["a", "b", "c"]);
  });
});

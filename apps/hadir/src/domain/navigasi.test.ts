import { describe, expect, it } from "vitest";
import { kebenaran } from "./izin";
import { type ItemNavigasi, kunciPerlu, navigasiUntuk } from "./navigasi";

// Fixture list: not the configured one.
const senarai: ItemNavigasi[] = [
  { kunci: "a", laluan: "", ikon: "kalendar" },
  { kunci: "b", laluan: "/b", ikon: "senarai", perlu: "urusTetapan" },
  { kunci: "c", laluan: "/c", ikon: "semak", perlu: "lihatLaporan" },
  { kunci: "d", laluan: "/d", ikon: "gear" },
];

const kunci = (r: ItemNavigasi[]) => r.map((i) => i.kunci);

describe("navigasiUntuk", () => {
  it("keeps the configured order when every permission is true", () => {
    expect(kunci(navigasiUntuk(senarai, { urusTetapan: true, lihatLaporan: true }))).toEqual(["a", "b", "c", "d"]);
  });

  it("drops an item whose permission is false", () => {
    expect(kunci(navigasiUntuk(senarai, { urusTetapan: true, lihatLaporan: false }))).toEqual(["a", "b", "d"]);
    expect(kunci(navigasiUntuk(senarai, { urusTetapan: false, lihatLaporan: false }))).toEqual(["a", "d"]);
  });

  it("always shows an item without `perlu`, even with no permissions at all", () => {
    expect(kunci(navigasiUntuk(senarai, {}))).toEqual(["a", "d"]);
  });

  it("drops an item whose permission is not in the record", () => {
    expect(kunci(navigasiUntuk(senarai, { urusTetapan: true }))).toEqual(["a", "b", "d"]);
  });

  it("does not change the input list", () => {
    const salinan = structuredClone(senarai);
    navigasiUntuk(senarai, {});
    expect(senarai).toEqual(salinan);
  });

  it("returns an empty list for an empty input", () => {
    expect(navigasiUntuk([], { urusTetapan: true })).toEqual([]);
  });
});

describe("navigasiUntuk with the permission table", () => {
  const tetapan: ItemNavigasi[] = [
    { kunci: "sesi", laluan: "", ikon: "kalendar" },
    { kunci: "tetapan", laluan: "/tetapan", ikon: "gear", perlu: "urusTetapan" },
  ];

  it("hides an item that needs `urusTetapan` from staf and pengguna, and shows it to pentadbir", () => {
    expect(kunci(navigasiUntuk(tetapan, kebenaran("pentadbir")))).toEqual(["sesi", "tetapan"]);
    expect(kunci(navigasiUntuk(tetapan, kebenaran("staf")))).toEqual(["sesi"]);
    expect(kunci(navigasiUntuk(tetapan, kebenaran("pengguna")))).toEqual(["sesi"]);
  });

  it("hides everything that needs a permission from an unknown role", () => {
    expect(kunci(navigasiUntuk(tetapan, kebenaran("lain")))).toEqual(["sesi"]);
  });

  it("`kunciPerlu` is exactly the keys of the permission record", () => {
    expect([...kunciPerlu].sort()).toEqual(Object.keys(kebenaran("pentadbir")).sort());
  });
});

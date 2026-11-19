import { describe, expect, it } from "vitest";
import { type ItemNavigasi, navigasiUntuk } from "./navigasi";

// Fixture list: not the configured one.
const senarai: ItemNavigasi[] = [
  { kunci: "a", laluan: "", ikon: "kalendar" },
  { kunci: "b", laluan: "/b", ikon: "senarai", perlu: "satu" },
  { kunci: "c", laluan: "/c", ikon: "semak", perlu: "dua" },
  { kunci: "d", laluan: "/d", ikon: "gear" },
];

const kunci = (r: ItemNavigasi[]) => r.map((i) => i.kunci);

describe("navigasiUntuk", () => {
  it("keeps the configured order when every permission is true", () => {
    expect(kunci(navigasiUntuk(senarai, { satu: true, dua: true }))).toEqual(["a", "b", "c", "d"]);
  });

  it("drops an item whose permission is false", () => {
    expect(kunci(navigasiUntuk(senarai, { satu: true, dua: false }))).toEqual(["a", "b", "d"]);
    expect(kunci(navigasiUntuk(senarai, { satu: false, dua: false }))).toEqual(["a", "d"]);
  });

  it("always shows an item without `perlu`, even with no permissions at all", () => {
    expect(kunci(navigasiUntuk(senarai, {}))).toEqual(["a", "d"]);
  });

  it("drops an item whose permission is not in the record", () => {
    expect(kunci(navigasiUntuk(senarai, { satu: true }))).toEqual(["a", "b", "d"]);
  });

  it("does not change the input list", () => {
    const salinan = structuredClone(senarai);
    navigasiUntuk(senarai, {});
    expect(senarai).toEqual(salinan);
  });

  it("returns an empty list for an empty input", () => {
    expect(navigasiUntuk([], { satu: true })).toEqual([]);
  });
});

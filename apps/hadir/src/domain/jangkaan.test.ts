import { describe, expect, it } from "vitest";
import { type AhliOrganisasi, pilihJangkaan } from "./jangkaan";

const ahli: AhliOrganisasi[] = [
  { penggunaId: "u-c", peranan: "pengguna" },
  { penggunaId: "u-a", peranan: "staf" },
  { penggunaId: "u-b", peranan: "pentadbir" },
  { penggunaId: "u-d", peranan: "pengguna" },
];

describe("pilihJangkaan by roles", () => {
  it("takes every member with one of the chosen roles, sorted", () => {
    expect(pilihJangkaan(ahli, { jenis: "peranan", peranan: ["pengguna"] })).toEqual({ ok: true, ids: ["u-c", "u-d"] });
    expect(pilihJangkaan(ahli, { jenis: "peranan", peranan: ["staf", "pentadbir"] })).toEqual({
      ok: true,
      ids: ["u-a", "u-b"],
    });
  });

  it("does not depend on the input order and has no duplicates", () => {
    const terbalik = [...ahli].reverse().concat(ahli[0] as AhliOrganisasi);
    expect(pilihJangkaan(terbalik, { jenis: "peranan", peranan: ["pengguna", "pengguna"] })).toEqual({
      ok: true,
      ids: ["u-c", "u-d"],
    });
  });

  it("gives an empty list, not a failure, when nobody holds the role or the organisation is empty", () => {
    expect(
      pilihJangkaan([{ penggunaId: "u-a", peranan: "staf" }], { jenis: "peranan", peranan: ["pentadbir"] }),
    ).toEqual({
      ok: true,
      ids: [],
    });
    expect(pilihJangkaan([], { jenis: "peranan", peranan: ["staf"] })).toEqual({ ok: true, ids: [] });
  });
});

describe("pilihJangkaan by a chosen subset", () => {
  it("returns the chosen members, unique and sorted, whatever their role", () => {
    expect(pilihJangkaan(ahli, { jenis: "pilihan", penggunaIds: ["u-d", "u-a", "u-d"] })).toEqual({
      ok: true,
      ids: ["u-a", "u-d"],
    });
  });

  it("accepts an empty subset", () => {
    expect(pilihJangkaan(ahli, { jenis: "pilihan", penggunaIds: [] })).toEqual({ ok: true, ids: [] });
  });

  it("fails and lists every unknown id once, sorted", () => {
    expect(pilihJangkaan(ahli, { jenis: "pilihan", penggunaIds: ["u-z", "u-a", "u-x", "u-z"] })).toEqual({
      ok: false,
      tidakDikenali: ["u-x", "u-z"],
    });
  });

  it("fails for any chosen id when the organisation has no members", () => {
    expect(pilihJangkaan([], { jenis: "pilihan", penggunaIds: ["u-a"] })).toEqual({
      ok: false,
      tidakDikenali: ["u-a"],
    });
  });
});

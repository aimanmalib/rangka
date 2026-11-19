import { peranan as semuaPeranan } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import { type Akses, boleh, bolehSebahagian, kebenaran, matriks, type TindakanHadir, tindakanHadir } from "./izin";

// The R10 table, written out cell by cell (independent of `matriks`): [pentadbir, staf, pengguna].
const R10: Record<TindakanHadir, [Akses, Akses, Akses]> = {
  bukaSesi: ["semua", "semua", "tidak"],
  tutupSesi: ["semua", "sendiri", "tidak"],
  paparKod: ["semua", "sendiri", "tidak"],
  daftarMasuk: ["semua", "semua", "semua"],
  lihatSenarai: ["semua", "semua", "tidak"],
  tandaManual: ["semua", "sendiri", "tidak"],
  lihatSendiri: ["semua", "semua", "semua"],
  urusTetapan: ["semua", "tidak", "tidak"],
  lihatLaporan: ["semua", "tidak", "tidak"],
};
const lajur = { pentadbir: 0, staf: 1, pengguna: 2 } as const;

describe("matriks", () => {
  it("has the three skeleton roles and every action", () => {
    expect(Object.keys(matriks).sort()).toEqual([...semuaPeranan].sort());
    expect(Object.keys(R10).sort()).toEqual([...tindakanHadir].sort());
    for (const p of semuaPeranan) expect(Object.keys(matriks[p]).sort()).toEqual([...tindakanHadir].sort());
  });

  for (const p of semuaPeranan) {
    for (const t of tindakanHadir) {
      const jangka = R10[t][lajur[p]];
      it(`${p} × ${t} is "${jangka}"`, () => {
        expect(matriks[p][t]).toBe(jangka);
        expect(boleh(p, t)).toBe(jangka === "semua");
        expect(boleh(p, t, { pemilik: false })).toBe(jangka === "semua");
        expect(boleh(p, t, { pemilik: true })).toBe(jangka !== "tidak");
        expect(bolehSebahagian(p, t)).toBe(jangka !== "tidak");
      });
    }
  }
});

describe("boleh", () => {
  it("refuses an unknown, empty or missing role for every action, even with pemilik", () => {
    for (const p of ["", "admin", "PENTADBIR", "toString", "__proto__", "constructor", null, undefined]) {
      for (const t of tindakanHadir) {
        expect(boleh(p, t, { pemilik: true })).toBe(false);
        expect(bolehSebahagian(p, t)).toBe(false);
      }
    }
  });

  it('a "sendiri" cell needs pemilik: true exactly', () => {
    expect(boleh("staf", "tutupSesi")).toBe(false);
    expect(boleh("staf", "tutupSesi", {})).toBe(false);
    expect(boleh("staf", "tutupSesi", { pemilik: false })).toBe(false);
    expect(boleh("staf", "tutupSesi", { pemilik: true })).toBe(true);
    expect(boleh("staf", "paparKod", { pemilik: true })).toBe(true);
  });

  it("pemilik never grants a cell that is not allowed for the role", () => {
    expect(boleh("pengguna", "tutupSesi", { pemilik: true })).toBe(false);
    expect(boleh("staf", "urusTetapan", { pemilik: true })).toBe(false);
  });
});

describe("kebenaran", () => {
  it("gives pentadbir everything", () => {
    expect(Object.values(kebenaran("pentadbir")).every(Boolean)).toBe(true);
  });

  it("gives staf the open, list and own-sesi controls but not settings or report", () => {
    expect(kebenaran("staf")).toEqual({
      bukaSesi: true,
      lihatSenarai: true,
      urusTetapan: false,
      lihatLaporan: false,
      tutupSesi: true,
      paparKod: true,
      tandaManual: true,
    });
  });

  it("gives pengguna nothing, and an unknown role nothing", () => {
    expect(Object.values(kebenaran("pengguna")).some(Boolean)).toBe(false);
    expect(Object.values(kebenaran(undefined)).some(Boolean)).toBe(false);
    expect(Object.values(kebenaran("lain")).some(Boolean)).toBe(false);
  });
});

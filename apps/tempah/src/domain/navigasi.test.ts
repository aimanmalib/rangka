import { describe, expect, it } from "vitest";
import { kebenaran } from "./izin";
import { type ItemNavigasi, kunciPerlu, navigasiUntuk } from "./navigasi";

// Fixture list: not the configured one.
const senarai: ItemNavigasi[] = [
  { kunci: "a", laluan: "", ikon: "kalendar" },
  { kunci: "b", laluan: "/b", ikon: "senarai", perlu: "buatTempahan" },
  { kunci: "c", laluan: "/c", ikon: "semak", perlu: "urusSemua" },
  { kunci: "d", laluan: "/d", ikon: "gear", perlu: "urusTetapan" },
];

const semua = {
  lihatNama: true,
  buatTempahan: true,
  batalSendiri: true,
  urusSemua: true,
  urusTetapan: true,
  lihatLaporan: true,
};
const tiada = {
  lihatNama: false,
  buatTempahan: false,
  batalSendiri: false,
  urusSemua: false,
  urusTetapan: false,
  lihatLaporan: false,
};

const kunci = (r: ItemNavigasi[]) => r.map((i) => i.kunci);

describe("navigasiUntuk", () => {
  it("keeps every item when every permission is true", () => {
    expect(kunci(navigasiUntuk(senarai, semua))).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps only items without a requirement when no permission is true", () => {
    expect(kunci(navigasiUntuk(senarai, tiada))).toEqual(["a"]);
  });

  it("filters by the named permission and keeps the configured order", () => {
    expect(kunci(navigasiUntuk(senarai, { ...tiada, urusTetapan: true }))).toEqual(["a", "d"]);
    expect(kunci(navigasiUntuk(senarai, { ...tiada, urusSemua: true, buatTempahan: true }))).toEqual(["a", "b", "c"]);
  });

  it("does not change the input list", () => {
    const salinan = structuredClone(senarai);
    navigasiUntuk(senarai, tiada);
    expect(senarai).toEqual(salinan);
  });

  it("returns an empty list for an empty input", () => {
    expect(navigasiUntuk([], semua)).toEqual([]);
  });

  it("works with the real permissions of every role", () => {
    for (const peranan of ["pentadbir", "staf", "pengguna"]) {
      const k = kebenaran(peranan);
      const hasil = navigasiUntuk(senarai, k);
      for (const i of senarai) {
        const dijangka = i.perlu === undefined || k[i.perlu];
        expect(hasil.includes(i)).toBe(dijangka);
      }
    }
  });

  it("every permission name is a boolean field of Kebenaran", () => {
    const k = kebenaran("pentadbir");
    for (const nama of kunciPerlu) expect(typeof k[nama]).toBe("boolean");
  });
});

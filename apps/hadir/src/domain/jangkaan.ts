// The expected list of a sesi (R5), built once when the sesi is opened.

import type { Peranan } from "@rangka/teras";

export interface AhliOrganisasi {
  penggunaId: string;
  peranan: Peranan;
}

export type ModJangkaan =
  | { jenis: "peranan"; peranan: readonly Peranan[] }
  | { jenis: "pilihan"; penggunaIds: readonly string[] };

export type HasilJangkaan = { ok: true; ids: string[] } | { ok: false; tidakDikenali: string[] };

const susun = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The expected list: by roles, every member holding one of the chosen roles; or a chosen subset, where every id must be
 * a member (otherwise `ok: false` with the unknown ids). The ids are unique and sorted by code unit, so the result does
 * not depend on the input order. An empty list is valid (R5: "0 / 0"). Serves R5.
 */
export function pilihJangkaan(ahli: readonly AhliOrganisasi[], mod: ModJangkaan): HasilJangkaan {
  if (mod.jenis === "peranan") {
    const dipilih = new Set<Peranan>(mod.peranan);
    const ids = new Set(ahli.filter((a) => dipilih.has(a.peranan)).map((a) => a.penggunaId));
    return { ok: true, ids: [...ids].sort(susun) };
  }
  const anggota = new Set(ahli.map((a) => a.penggunaId));
  const dipilih = new Set(mod.penggunaIds);
  const tidakDikenali = [...dipilih].filter((id) => !anggota.has(id)).sort(susun);
  if (tidakDikenali.length > 0) return { ok: false, tidakDikenali };
  return { ok: true, ids: [...dipilih].sort(susun) };
}

// Permission table of Hadir (R10). Pure: no DB, no clock, no Next.
// The rules live in ONE table, `matriks`, which mirrors the R10 table of `.kiro/specs/hadir/requirements.md`.
// Services call `boleh` and refuse with `RalatAkses`; pages call `kebenaran` to hide controls. Hiding is never enforcement.

import type { Peranan } from "@rangka/teras";

/** The closed list of things a member may try to do. One entry per R10 row (the last row is split in two). */
export const tindakanHadir = [
  /** Open a sesi. */
  "bukaSesi",
  /** Close a sesi. */
  "tutupSesi",
  /** Show the projector page and read its kod. */
  "paparKod",
  /** Check in to an open sesi. */
  "daftarMasuk",
  /** See all sesi of the organisation and who attended each (counts, names). */
  "lihatSenarai",
  /** Mark a person present by hand, or undo a manual mark. */
  "tandaManual",
  /** See one's own kehadiran. */
  "lihatSendiri",
  /** Edit Hadir settings. */
  "urusTetapan",
  /** View the report and export CSV. */
  "lihatLaporan",
] as const;

export type TindakanHadir = (typeof tindakanHadir)[number];

/** "semua": any sesi. "sendiri": only a sesi the user opened (`pembuka_id`). "tidak": never. */
export type Akses = "semua" | "sendiri" | "tidak";

/** R10, one row per role and one column per action. The type makes a missing role or action a compile error. */
export const matriks: Readonly<Record<Peranan, Readonly<Record<TindakanHadir, Akses>>>> = {
  pentadbir: {
    bukaSesi: "semua",
    tutupSesi: "semua",
    paparKod: "semua",
    daftarMasuk: "semua",
    lihatSenarai: "semua",
    tandaManual: "semua",
    lihatSendiri: "semua",
    urusTetapan: "semua",
    lihatLaporan: "semua",
  },
  staf: {
    bukaSesi: "semua",
    tutupSesi: "sendiri",
    paparKod: "sendiri",
    daftarMasuk: "semua",
    lihatSenarai: "semua",
    tandaManual: "sendiri",
    lihatSendiri: "semua",
    urusTetapan: "tidak",
    lihatLaporan: "tidak",
  },
  pengguna: {
    bukaSesi: "tidak",
    tutupSesi: "tidak",
    paparKod: "tidak",
    daftarMasuk: "semua",
    lihatSenarai: "tidak",
    tandaManual: "tidak",
    lihatSendiri: "semua",
    urusTetapan: "tidak",
    lihatLaporan: "tidak",
  },
};

export interface KonteksIzin {
  /** True when the sesi was opened by the user (`pembuka_id` = the actor). Only "sendiri" cells read it. */
  pemilik?: boolean;
}

function sel(peranan: string | null | undefined, tindakan: TindakanHadir): Akses {
  if (typeof peranan !== "string" || !Object.hasOwn(matriks, peranan)) return "tidak";
  return matriks[peranan as Peranan][tindakan];
}

/**
 * May `peranan` do `tindakan`? An unknown or missing role gets false.
 * A "sendiri" cell needs `pemilik: true`: it is about a sesi the user opened, so false for someone else's.
 */
export function boleh(peranan: string | null | undefined, tindakan: TindakanHadir, konteks: KonteksIzin = {}): boolean {
  const akses = sel(peranan, tindakan);
  if (akses === "tidak") return false;
  return akses === "semua" ? true : konteks.pemilik === true;
}

/** True when the role has the right for at least some sesi ("semua" or "sendiri"). Refuses a role with none, before any read. */
export function bolehSebahagian(peranan: string | null | undefined, tindakan: TindakanHadir): boolean {
  return sel(peranan, tindakan) !== "tidak";
}

/** What a page needs to decide which controls to show. Booleans only, so it can be passed to client components. */
export type Kebenaran = {
  bukaSesi: boolean;
  lihatSenarai: boolean;
  urusTetapan: boolean;
  lihatLaporan: boolean;
  /** Some sesi (own or all): the caller still checks ownership per sesi with `boleh(..., { pemilik })`. */
  tutupSesi: boolean;
  paparKod: boolean;
  tandaManual: boolean;
};

export function kebenaran(peranan: string | null | undefined): Kebenaran {
  return {
    bukaSesi: boleh(peranan, "bukaSesi"),
    lihatSenarai: boleh(peranan, "lihatSenarai"),
    urusTetapan: boleh(peranan, "urusTetapan"),
    lihatLaporan: boleh(peranan, "lihatLaporan"),
    tutupSesi: bolehSebahagian(peranan, "tutupSesi"),
    paparKod: bolehSebahagian(peranan, "paparKod"),
    tandaManual: bolehSebahagian(peranan, "tandaManual"),
  };
}

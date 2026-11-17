// Permission matrix of Tempah (R10). Pure: no DB, no clock, no Next.
// The rules live in ONE table, `matriks`, which mirrors the R10 table of `.kiro/specs/tempah/requirements.md`.
// Services call `boleh` and refuse with `RalatAkses`; pages call `kebenaran` to hide controls. Hiding is never enforcement.

import type { Peranan } from "@rangka/teras";
import type { StatusTempahan } from "../db/skema";

/** The closed list of things a user may try to do. One entry per R10 row (the last row is split in two). */
export const tindakanTempah = [
  /** View the day grid: taken or free, with the booking title. */
  "lihatGrid",
  /** Make a tempahan. */
  "buatTempahan",
  /** Cancel a tempahan the user made. Needs `pemilik: true`. */
  "batalSendiri",
  /** Cancel, approve or reject any tempahan of the organisation. */
  "urusSemua",
  /** See the booker's name on a tempahan. */
  "lihatNama",
  /** Edit sumber and Tempah settings. */
  "urusTetapan",
  /** View the utilisation report. */
  "lihatLaporan",
] as const;

export type TindakanTempah = (typeof tindakanTempah)[number];

/** R10, one row per action and one column per role. The type makes a missing role or action a compile error. */
export const matriks: Readonly<Record<Peranan, Readonly<Record<TindakanTempah, boolean>>>> = {
  pentadbir: {
    lihatGrid: true,
    buatTempahan: true,
    batalSendiri: true,
    urusSemua: true,
    lihatNama: true,
    urusTetapan: true,
    lihatLaporan: true,
  },
  staf: {
    lihatGrid: true,
    buatTempahan: true,
    batalSendiri: true,
    urusSemua: false,
    lihatNama: true,
    urusTetapan: false,
    lihatLaporan: false,
  },
  pengguna: {
    lihatGrid: true,
    buatTempahan: false,
    batalSendiri: false,
    urusSemua: false,
    lihatNama: false,
    urusTetapan: false,
    lihatLaporan: false,
  },
};

export interface KonteksIzin {
  /** True when the tempahan was made by the user. Only `batalSendiri` reads it; without it the answer is no. */
  pemilik?: boolean;
}

/**
 * May `peranan` do `tindakan`? An unknown or missing role gets false.
 * `batalSendiri` also needs `pemilik: true`: it is about a tempahan the user made, so false for someone else's.
 */
export function boleh(
  peranan: string | null | undefined,
  tindakan: TindakanTempah,
  konteks: KonteksIzin = {},
): boolean {
  if (typeof peranan !== "string" || !Object.hasOwn(matriks, peranan)) return false;
  const baris = matriks[peranan as Peranan];
  if (!baris[tindakan]) return false;
  return tindakan === "batalSendiri" ? konteks.pemilik === true : true;
}

/**
 * May `peranan` move a tempahan to status `ke`? Pentadbir may do every edge (`urusSemua`);
 * anyone else may only cancel a tempahan they own. The legal edges themselves are `peralihanSah`.
 */
export function bolehUbahStatus(
  peranan: string | null | undefined,
  ke: StatusTempahan,
  konteks: KonteksIzin = {},
): boolean {
  if (boleh(peranan, "urusSemua")) return true;
  return ke === "dibatalkan" && boleh(peranan, "batalSendiri", konteks);
}

/** What a page needs to decide which controls to show. Booleans only, so it can be passed to client components. */
export interface Kebenaran {
  lihatNama: boolean;
  buatTempahan: boolean;
  /** Cancel own tempahan (the caller still checks ownership per row). */
  batalSendiri: boolean;
  /** Cancel, approve or reject any tempahan. */
  urusSemua: boolean;
  urusTetapan: boolean;
  lihatLaporan: boolean;
}

export function kebenaran(peranan: string | null | undefined): Kebenaran {
  return {
    lihatNama: boleh(peranan, "lihatNama"),
    buatTempahan: boleh(peranan, "buatTempahan"),
    batalSendiri: boleh(peranan, "batalSendiri", { pemilik: true }),
    urusSemua: boleh(peranan, "urusSemua"),
    urusTetapan: boleh(peranan, "urusTetapan"),
    lihatLaporan: boleh(peranan, "lihatLaporan"),
  };
}

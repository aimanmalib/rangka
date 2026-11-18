// Projector view model (R9): what the server sends, and the rule the browser applies to it. Neither reads a clock.

import type { TetapanHadir } from "../tetapan/skema";
import { type InputKeadaan, keadaanBerkesan, type SebabTutup } from "./keadaan";
import { bakiMs, indeksTetingkap } from "./tetingkap";

/**
 * Payload of the projector endpoint without the kod. Open: the window, the time left in it (server clock), the polling
 * interval, and `adaKod: true`, the flag that the service adds the kod (task 11). Closed or not started: the reason
 * only, with no kod field at all.
 */
export type DenyutAsas =
  | { keadaan: "dibuka"; tetingkap: number; bakiMs: number; saatDenyut: number; adaKod: true }
  | { keadaan: "ditutup"; sebab: SebabTutup };

/**
 * Builds the payload from the effective state at `sekarang`. `saatPutaran` is the sesi's own copy; `saatDenyut` is the
 * organisation setting read on each page load. Serves R6, R9.
 */
export function binaDenyut(
  sesi: InputKeadaan,
  setelan: Pick<TetapanHadir, "saatPutaran" | "saatDenyut">,
  sekarang: number,
): DenyutAsas {
  const keadaan = keadaanBerkesan(sesi, sekarang);
  if (keadaan.jenis === "ditutup") return { keadaan: "ditutup", sebab: keadaan.sebab };
  const n = indeksTetingkap(sesi.mula, setelan.saatPutaran, sekarang);
  const baki = bakiMs(sesi.mula, setelan.saatPutaran, sekarang);
  // An open sesi has `sekarang >= mula`, so both are set; this only narrows the types.
  if (n === null || baki === null) return { keadaan: "ditutup", sebab: "belumMula" };
  return { keadaan: "dibuka", tetingkap: n, bakiMs: baki, saatDenyut: setelan.saatDenyut, adaKod: true };
}

export type PaparanKod =
  | { jenis: "tunjuk"; bakiMs: number; saat: number }
  | { jenis: "tidakTerkini"; sebab: "habis" | "gagal" };

/**
 * What the projector shows. `bakiMs` is what the server sent with the last good poll; `berlaluMs` is the time since it
 * arrived, measured by the client with `performance.now()` (never a wall clock); `pollGagal` is true when the last poll
 * failed. A failed poll hides the kod, and so does a countdown that has reached 0 (a non-finite value counts as
 * reached). Otherwise the kod is shown with the milliseconds left and the seconds rounded up for the text. Serves R9.
 */
export function paparanKod(bakiDiterima: number, berlaluMs: number, pollGagal: boolean): PaparanKod {
  if (pollGagal) return { jenis: "tidakTerkini", sebab: "gagal" };
  const baki = bakiDiterima - berlaluMs;
  if (!(baki > 0)) return { jenis: "tidakTerkini", sebab: "habis" };
  return { jenis: "tunjuk", bakiMs: baki, saat: Math.ceil(baki / 1000) };
}

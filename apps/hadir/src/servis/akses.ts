// Access check shared by the Hadir services. The rules are in `domain/izin.ts`; this file only looks the role up.
// A non-member and a refused role get the same `RalatAkses`.

import type { Peranan } from "@rangka/teras";
import { type Db, pastikanDibenarkan, RalatAkses } from "@rangka/teras/pelayan";
import { boleh, bolehSebahagian, type KonteksIzin, type TindakanHadir } from "../domain/izin";

/** The member's role if the matrix allows `tindakan`, otherwise `RalatAkses` (also for a non-member). */
export function pastikanIzin(
  db: Pick<Db, "select">,
  organisasiId: string,
  aktorId: string,
  tindakan: TindakanHadir,
  konteks: KonteksIzin = {},
): Promise<Peranan> {
  return pastikanDibenarkan(db, organisasiId, aktorId, (p) => boleh(p, tindakan, konteks));
}

/** Step one of an "own" action: the role has the right for some sesi, else `RalatAkses` before any sesi is read. */
export function pastikanSebahagian(
  db: Pick<Db, "select">,
  organisasiId: string,
  aktorId: string,
  tindakan: TindakanHadir,
): Promise<Peranan> {
  return pastikanDibenarkan(db, organisasiId, aktorId, (p) => bolehSebahagian(p, tindakan));
}

/** Step two, after the sesi of THIS organisation was read: the role may do `tindakan` on this sesi, else `RalatAkses`. */
export function pastikanPemilik(
  peranan: Peranan,
  aktorId: string,
  tindakan: TindakanHadir,
  sesi: { pembuka_id: string },
): void {
  if (!boleh(peranan, tindakan, { pemilik: sesi.pembuka_id === aktorId })) throw new RalatAkses();
}

/** Same for an action on one sesi: a "sendiri" cell passes only when the sesi was opened by the actor. */
export function pastikanIzinSesi(
  db: Pick<Db, "select">,
  organisasiId: string,
  aktorId: string,
  tindakan: TindakanHadir,
  sesi: { pembuka_id: string },
): Promise<Peranan> {
  return pastikanIzin(db, organisasiId, aktorId, tindakan, { pemilik: sesi.pembuka_id === aktorId });
}

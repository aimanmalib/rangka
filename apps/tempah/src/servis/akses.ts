// Access check shared by the Tempah services. The rules are in `domain/izin.ts`; this file only looks the role up.

import type { Peranan } from "@rangka/teras";
import { type Db, perananAhli, RalatAkses } from "@rangka/teras/pelayan";
import { boleh, type KonteksIzin, type TindakanTempah } from "../domain/izin";

/** The member's role in the organisation. Not a member → `RalatAkses`. */
export async function perananDiperlukan(
  db: Pick<Db, "select">,
  organisasiId: string,
  aktorId: string,
): Promise<Peranan> {
  const peranan = await perananAhli(db, organisasiId, aktorId);
  if (peranan === null) throw new RalatAkses();
  return peranan;
}

/** The member's role if the matrix allows `tindakan`, otherwise `RalatAkses` (also for a non-member). */
export async function pastikanIzin(
  db: Pick<Db, "select">,
  organisasiId: string,
  aktorId: string,
  tindakan: TindakanTempah,
  konteks: KonteksIzin = {},
): Promise<Peranan> {
  const peranan = await perananDiperlukan(db, organisasiId, aktorId);
  if (!boleh(peranan, tindakan, konteks)) throw new RalatAkses();
  return peranan;
}

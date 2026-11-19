// Member read for the open-a-sesi form (R5): the people a sesi can be expected to include. Members of ONE organisation
// only, and only id, name and role leave here (no email). Read only; needs the `bukaSesi` permission.

import type { Peranan } from "@rangka/teras";
import { type Db, skema } from "@rangka/teras/pelayan";
import { asc, eq } from "drizzle-orm";
import { pastikanIzin } from "./akses";

export interface AhliRingkas {
  id: string;
  nama: string;
  peranan: Peranan;
}

/** Members of the organisation by name (then id). Needs `bukaSesi`: only the open form uses it (`RalatAkses` otherwise). */
export async function senaraiAhli(
  db: Pick<Db, "select">,
  p: { organisasiId: string; aktorId: string },
): Promise<AhliRingkas[]> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "bukaSesi");
  const baris = await db
    .select({ id: skema.pengguna.id, nama: skema.pengguna.name, peranan: skema.ahli.peranan })
    .from(skema.ahli)
    .innerJoin(skema.pengguna, eq(skema.pengguna.id, skema.ahli.pengguna_id))
    .where(eq(skema.ahli.organisasi_id, p.organisasiId))
    .orderBy(asc(skema.pengguna.name), asc(skema.pengguna.id));
  return baris.map((b) => ({ id: b.id, nama: b.nama, peranan: b.peranan as Peranan }));
}

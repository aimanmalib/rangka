// Member read for the open-a-sesi form (R5): the people a sesi can be expected to include. Members of ONE organisation
// only, and only id, name and role leave here (no email). Read only; the caller must itself be a member.

import { type Peranan, peranan } from "@rangka/teras";
import { type Db, pastikanPeranan, skema } from "@rangka/teras/pelayan";
import { asc, eq } from "drizzle-orm";

export interface AhliRingkas {
  id: string;
  nama: string;
  peranan: Peranan;
}

/** Members of the organisation by name (then id). `RalatAkses` when `aktorId` is not a member. */
export async function senaraiAhli(
  db: Pick<Db, "select">,
  p: { organisasiId: string; aktorId: string },
): Promise<AhliRingkas[]> {
  await pastikanPeranan(db, p.organisasiId, p.aktorId, peranan);
  const baris = await db
    .select({ id: skema.pengguna.id, nama: skema.pengguna.name, peranan: skema.ahli.peranan })
    .from(skema.ahli)
    .innerJoin(skema.pengguna, eq(skema.pengguna.id, skema.ahli.pengguna_id))
    .where(eq(skema.ahli.organisasi_id, p.organisasiId))
    .orderBy(asc(skema.pengguna.name), asc(skema.pengguna.id));
  return baris.map((b) => ({ id: b.id, nama: b.nama, peranan: b.peranan as Peranan }));
}

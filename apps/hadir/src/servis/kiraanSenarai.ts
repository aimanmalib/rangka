// Attended counts for the rows of the sesi list (R5): x = expected people marked present, extras apart. One grouped query
// for the whole page, filtered by organisation. The size of the expected list (y) comes with `senaraiSesi`. No kod is read.

import { peranan } from "@rangka/teras";
import { type Db, pastikanPeranan } from "@rangka/teras/pelayan";
import { and, eq, inArray, sql } from "drizzle-orm";
import { kehadiran } from "../db/skema";

export interface KiraanBaris {
  /** Expected people marked present (`hadir` or `lewat`). */
  x: number;
  /** People marked who were not on the expected list. */
  tambahan: number;
}

/** Counts by sesi id; a sesi nobody attended is absent from the map. Members only (`RalatAkses` otherwise). */
export async function kiraanHadirSesi(
  db: Pick<Db, "select">,
  p: { organisasiId: string; aktorId: string; sesiIds: readonly string[] },
): Promise<Map<string, KiraanBaris>> {
  await pastikanPeranan(db, p.organisasiId, p.aktorId, peranan);
  const hasil = new Map<string, KiraanBaris>();
  if (p.sesiIds.length === 0) return hasil;

  const baris = await db
    .select({
      sesiId: kehadiran.sesi_id,
      x: sql<number>`coalesce(sum(case when ${kehadiran.dijangka} then 1 else 0 end), 0)`,
      jumlah: sql<number>`count(*)`,
    })
    .from(kehadiran)
    .where(and(eq(kehadiran.organisasi_id, p.organisasiId), inArray(kehadiran.sesi_id, [...p.sesiIds])))
    .groupBy(kehadiran.sesi_id);
  for (const b of baris) {
    const x = Number(b.x);
    hasil.set(b.sesiId, { x, tambahan: Number(b.jumlah) - x });
  }
  return hasil;
}

// Read side of the approval screen (R9, R10): the waiting requests and the approved ones that have not started.
// Only a role with `urusSemua` may call it. The role is checked before any row is read, like `ubahStatus`.
// Re-exported from `tempahan.ts`.

import { type Db, skema } from "@rangka/teras/pelayan";
import { and, asc, count, eq, gt } from "drizzle-orm";
import { type StatusTempahan, sumber, tempahan } from "../db/skema";
import { pastikanIzin } from "./akses";

/** One tempahan on the approval screen, with the booker's display name (pentadbir only sees this list). */
export interface BarisKelulusan {
  id: string;
  sumber_id: string;
  nama_ms: string;
  nama_en: string;
  mula: number;
  tamat: number;
  tajuk: string | null;
  catatan: string | null;
  penempah: string;
}

export interface ParamKelulusan {
  organisasiId: string;
  aktorId: string;
  /** The current instant, passed in. Rows that start at or before it are not listed. */
  sekarang: Date;
  /** Row cap per list, from config. */
  had: number;
}

async function bacaStatus(db: Pick<Db, "select">, p: ParamKelulusan, status: StatusTempahan) {
  return db
    .select({
      id: tempahan.id,
      sumber_id: tempahan.sumber_id,
      nama_ms: sumber.nama_ms,
      nama_en: sumber.nama_en,
      mula: tempahan.mula,
      tamat: tempahan.tamat,
      tajuk: tempahan.tajuk,
      catatan: tempahan.catatan,
      penempah: skema.pengguna.name,
    })
    .from(tempahan)
    .innerJoin(sumber, and(eq(sumber.organisasi_id, tempahan.organisasi_id), eq(sumber.id, tempahan.sumber_id)))
    .innerJoin(skema.pengguna, eq(skema.pengguna.id, tempahan.pengguna_id))
    .where(
      // (organisasi_id, status, mula) is the index of this filter and of the order.
      and(
        eq(tempahan.organisasi_id, p.organisasiId),
        eq(tempahan.status, status),
        gt(tempahan.mula, p.sekarang.getTime()),
      ),
    )
    .orderBy(asc(tempahan.mula), asc(tempahan.id))
    .limit(p.had);
}

/**
 * `menunggu` (waiting for a decision) and `akanDatang` (`diluluskan`, not started) of the organisation, soonest first.
 * Throws `RalatAkses` for a role without `urusSemua` and for a non-member.
 */
export async function senaraiKelulusan(
  db: Pick<Db, "select">,
  p: ParamKelulusan,
): Promise<{ menunggu: BarisKelulusan[]; akanDatang: BarisKelulusan[] }> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "urusSemua");
  const menunggu = await bacaStatus(db, p, "menunggu");
  const akanDatang = await bacaStatus(db, p, "diluluskan");
  return { menunggu, akanDatang };
}

/** How many requests wait for a decision (not started). Same access rule as `senaraiKelulusan`. */
export async function bilMenunggu(db: Pick<Db, "select">, p: Omit<ParamKelulusan, "had">): Promise<number> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "urusSemua");
  const [baris] = await db
    .select({ bil: count() })
    .from(tempahan)
    .where(
      and(
        eq(tempahan.organisasi_id, p.organisasiId),
        eq(tempahan.status, "menunggu"),
        gt(tempahan.mula, p.sekarang.getTime()),
      ),
    );
  return baris?.bil ?? 0;
}

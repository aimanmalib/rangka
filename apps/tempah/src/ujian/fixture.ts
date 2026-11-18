// Fixtures for Tempah tests: organisation, users, sumber, settings. Everything here is invented data.
// Settings helpers start from the loaded defaults and let a test override what it needs, so no test hard-codes a limit.

import { tetapanLalai } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import { sumber, tetapanTempah } from "../db/skema";
import { type TetapanTempah, tetapanTempahLalai } from "../tetapan/skema";

const ASAS = new Date(Date.UTC(2030, 0, 1));

/** Tempah settings: the loaded defaults with `ganti` applied. Returns a fresh object. */
export function tetapanTempahContoh(ganti: Partial<TetapanTempah> = {}): TetapanTempah {
  return { ...structuredClone(tetapanTempahLalai), ...ganti };
}

/** Skeleton settings of an organisation: the teras defaults with `ganti` applied (zone, opening hours …). */
export function tetapanOrgContoh(ganti: Partial<typeof tetapanLalai> = {}): typeof tetapanLalai {
  return { ...structuredClone(tetapanLalai), ...ganti };
}

/** Write a raw Tempah settings row, valid or not (to test the fallback). */
export async function tulisTetapanTempahMentah(
  db: Db,
  organisasiId: string,
  data: Record<string, unknown>,
): Promise<void> {
  await db
    .insert(tetapanTempah)
    .values({ organisasi_id: organisasiId, data, dikemas_kini_pada: ASAS.getTime() })
    .onConflictDoUpdate({ target: tetapanTempah.organisasi_id, set: { data } });
}

export async function buatSumber(db: Db, organisasiId: string, id: string, jenis: string, aktif = true): Promise<void> {
  await db.insert(sumber).values({
    id,
    organisasi_id: organisasiId,
    nama_ms: `Sumber ${id}`,
    nama_en: `Resource ${id}`,
    jenis,
    kapasiti: null,
    aktif,
    dicipta_pada: ASAS.getTime(),
    dikemas_kini_pada: ASAS.getTime(),
  });
}

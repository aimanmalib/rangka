// Fixtures for Tempah tests: organisation, users, sumber, settings. Everything here is invented data.
// Settings helpers start from the loaded defaults and let a test override what it needs, so no test hard-codes a limit.

import type { Peranan } from "@rangka/teras";
import { tetapanLalai } from "@rangka/teras";
import { type Db, skema } from "@rangka/teras/pelayan";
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

export async function buatOrganisasi(db: Db, id: string, slug = `slug-${id}`): Promise<void> {
  await db.insert(skema.organisasi).values({ id, slug, nama: `Organisasi ${id}` });
}

export async function buatPenggunaDanAhli(
  db: Db,
  organisasiId: string,
  penggunaId: string,
  peranan: Peranan,
): Promise<void> {
  const ada = await db.select({ id: skema.pengguna.id }).from(skema.pengguna);
  if (!ada.some((p) => p.id === penggunaId)) {
    await db.insert(skema.pengguna).values({
      id: penggunaId,
      name: `Pengguna ${penggunaId}`,
      email: `${penggunaId}@contoh.test`,
      emailVerified: false,
      createdAt: ASAS,
      updatedAt: ASAS,
    });
  }
  await db.insert(skema.ahli).values({ organisasi_id: organisasiId, pengguna_id: penggunaId, peranan });
}

/** Write skeleton settings (zone, opening hours …) for an organisation. */
export async function tulisTetapanOrg(db: Db, organisasiId: string, data: typeof tetapanLalai): Promise<void> {
  await db
    .insert(skema.tetapan)
    .values({ organisasi_id: organisasiId, data, dikemas_kini_pada: ASAS })
    .onConflictDoUpdate({ target: skema.tetapan.organisasi_id, set: { data, dikemas_kini_pada: ASAS } });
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

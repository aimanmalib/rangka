// Tempah settings service. Stored in `tetapan_tempah` (not in teras `tetapan`, which would strip unknown keys on save).

import { catatAudit, type Db, type RalatMedan } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import { tetapanTempah } from "../db/skema";
import { skemaTetapanTempah, type TetapanTempah, tetapanTempahLalai } from "../tetapan/skema";
import { pastikanIzin } from "./akses";

export type HasilSimpanTempah = { ok: true; tetapan: TetapanTempah } | { ok: false; ralat: RalatMedan[] };

/**
 * Settings of an organisation. Falls back to the defaults when there is no row or the stored
 * object is invalid (the rules are cross-field, so there is no per-key merge). Never throws.
 */
export async function bacaTetapanTempah(db: Pick<Db, "select">, organisasiId: string): Promise<TetapanTempah> {
  const baris = await db
    .select({ data: tetapanTempah.data })
    .from(tetapanTempah)
    .where(eq(tetapanTempah.organisasi_id, organisasiId))
    .limit(1);

  const simpanan = baris[0]?.data;
  if (simpanan === undefined || simpanan === null || typeof simpanan !== "object") {
    return structuredClone(tetapanTempahLalai);
  }

  const hasil = skemaTetapanTempah.safeParse({ ...tetapanTempahLalai, ...simpanan });
  return hasil.success ? hasil.data : structuredClone(tetapanTempahLalai);
}

/**
 * Save Tempah settings. Pentadbir only (`RalatAkses` otherwise). Validates, then upserts and appends the
 * audit entry in one transaction. Saving identical settings writes nothing and records no audit.
 * New rules apply to new bookings only; no tempahan row is touched here (R3).
 */
export async function simpanTetapanTempah(
  db: Db,
  params: { organisasiId: string; aktorId: string; data: unknown; sekarang?: Date },
): Promise<HasilSimpanTempah> {
  await pastikanIzin(db, params.organisasiId, params.aktorId, "urusTetapan");

  const pengesahan = skemaTetapanTempah.safeParse(params.data);
  if (!pengesahan.success) {
    return {
      ok: false,
      ralat: pengesahan.error.issues.map((isu) => ({ medan: isu.path.join(".") || "umum", kunci: isu.message })),
    };
  }
  const baharu = pengesahan.data;

  const lama = await bacaTetapanTempah(db, params.organisasiId);
  const kunciDiubah = (Object.keys(baharu) as (keyof TetapanTempah)[]).filter(
    (kunci) => JSON.stringify(baharu[kunci]) !== JSON.stringify(lama[kunci]),
  );
  if (kunciDiubah.length === 0) return { ok: true, tetapan: baharu };

  const sekarang = (params.sekarang ?? new Date()).getTime();
  const data = baharu as unknown as Record<string, unknown>;

  await db.transaction(async (tx) => {
    await tx
      .insert(tetapanTempah)
      .values({ organisasi_id: params.organisasiId, data, dikemas_kini_pada: sekarang })
      .onConflictDoUpdate({ target: tetapanTempah.organisasi_id, set: { data, dikemas_kini_pada: sekarang } });

    await catatAudit(tx, {
      organisasiId: params.organisasiId,
      aktorId: params.aktorId,
      tindakan: "tetapan.tempah.simpan",
      sasaran: "tetapan.tempah",
      butiran: {
        kunciDiubah,
        daripada: Object.fromEntries(kunciDiubah.map((kunci) => [kunci, lama[kunci]])),
        kepada: Object.fromEntries(kunciDiubah.map((kunci) => [kunci, baharu[kunci]])),
      },
    });
  });

  return { ok: true, tetapan: baharu };
}

// Tempah settings service. Stored in `tetapan_tempah` (not in teras `tetapan`, which would strip unknown keys on save).

import { catatAudit, type Db } from "@rangka/teras/pelayan";
import { and, eq, inArray } from "drizzle-orm";
import { sumber, tetapanTempah } from "../db/skema";
import type { RalatBorang } from "../domain/borangTetapan";
import { skemaTetapanTempah, type TetapanTempah, tetapanTempahLalai } from "../tetapan/skema";
import { pastikanIzin } from "./akses";

/** `ralat` entries may carry `nilai` (for example the labels of a type that is still in use). */
export type HasilSimpanTempah = { ok: true; tetapan: TetapanTempah } | { ok: false; ralat: RalatBorang[] };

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
  const dibuang = lama.jenisSumber.filter((j) => !baharu.jenisSumber.some((b) => b.kunci === j.kunci));

  // The check and the write share one write transaction, so a sumber created meanwhile cannot slip in under a removed type.
  const digunakan = await db.transaction(async (tx): Promise<RalatBorang[]> => {
    const ralatJenis = await jenisMasihDigunakan(tx, params.organisasiId, dibuang);
    if (ralatJenis.length > 0) return ralatJenis;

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
    return [];
  });

  if (digunakan.length > 0) return { ok: false, ralat: digunakan };
  return { ok: true, tetapan: baharu };
}

/**
 * One error per removed type that any sumber of the organisation, active or not, still has. Existing sumber and their
 * tempahan keep their type, so such a type cannot go. The labels travel as values for the message.
 */
async function jenisMasihDigunakan(
  db: Pick<Db, "select">,
  organisasiId: string,
  dibuang: TetapanTempah["jenisSumber"],
): Promise<RalatBorang[]> {
  if (dibuang.length === 0) return [];
  const baris = await db
    .select({ jenis: sumber.jenis })
    .from(sumber)
    .where(
      and(
        eq(sumber.organisasi_id, organisasiId),
        inArray(
          sumber.jenis,
          dibuang.map((j) => j.kunci),
        ),
      ),
    );
  const guna = new Set(baris.map((b) => b.jenis));
  return dibuang
    .filter((j) => guna.has(j.kunci))
    .map((j) => ({
      medan: "jenisSumber",
      kunci: "ralat.tempah.tetapan.jenisDigunakan",
      nilai: { kunci: j.kunci, labelMs: j.label.ms, labelEn: j.label.en },
    }));
}

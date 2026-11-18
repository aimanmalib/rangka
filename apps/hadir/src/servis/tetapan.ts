// Hadir settings service. Stored in `tetapan_hadir` (not in teras `tetapan`, which would strip unknown keys on save).

import { bezaTetapan, gabungDenganLalai, type RalatTetapan, ralatDariIsu } from "@rangka/teras";
import { catatAudit, type Db, pastikanPeranan } from "@rangka/teras/pelayan";
import { and, eq, inArray } from "drizzle-orm";
import { sesiHadir, tetapanHadir } from "../db/skema";
import { kunciRalatTetapanHadir, skemaTetapanHadir, type TetapanHadir, tetapanHadirLalai } from "../tetapan/skema";

/** `ralat` entries may carry `nilai` (for example the labels of a type that is still in use). */
export type HasilSimpanHadir = { ok: true; tetapan: TetapanHadir } | { ok: false; ralat: RalatTetapan[] };

/** Settings of an organisation: the defaults when there is no row or the stored object is invalid. Never throws. */
export async function bacaTetapanHadir(db: Pick<Db, "select">, organisasiId: string): Promise<TetapanHadir> {
  const baris = await db
    .select({ data: tetapanHadir.data })
    .from(tetapanHadir)
    .where(eq(tetapanHadir.organisasi_id, organisasiId))
    .limit(1);
  return gabungDenganLalai(skemaTetapanHadir, tetapanHadirLalai, baris[0]?.data);
}

/**
 * Save Hadir settings. Pentadbir only (`RalatAkses` otherwise; the permission table replaces this in P10). Validates,
 * then checks removed types, upserts and appends the audit entry in one transaction. Identical settings write nothing.
 * Existing sesi keep the values copied onto them when they were opened (R3).
 */
export async function simpanTetapanHadir(
  db: Db,
  params: { organisasiId: string; aktorId: string; data: unknown; sekarang?: Date },
): Promise<HasilSimpanHadir> {
  await pastikanPeranan(db, params.organisasiId, params.aktorId, ["pentadbir"]);

  const pengesahan = skemaTetapanHadir.safeParse(params.data);
  if (!pengesahan.success) return { ok: false, ralat: ralatDariIsu(pengesahan.error.issues) };
  const baharu = pengesahan.data;

  const lama = await bacaTetapanHadir(db, params.organisasiId);
  const { kunciDiubah, butiran } = bezaTetapan(lama, baharu);
  if (kunciDiubah.length === 0) return { ok: true, tetapan: baharu };

  const sekarang = (params.sekarang ?? new Date()).getTime();
  const data = baharu as unknown as Record<string, unknown>;
  const dibuang = lama.jenisSesi.filter((j) => !baharu.jenisSesi.some((b) => b.kunci === j.kunci));

  // The check and the write share one write transaction, so a sesi opened meanwhile cannot slip in under a removed type.
  const ralat = await db.transaction(async (tx): Promise<RalatTetapan[]> => {
    const digunakan = await jenisMasihDigunakan(tx, params.organisasiId, dibuang);
    if (digunakan.length > 0) return digunakan;

    await tx
      .insert(tetapanHadir)
      .values({ organisasi_id: params.organisasiId, data, dikemas_kini_pada: sekarang })
      .onConflictDoUpdate({ target: tetapanHadir.organisasi_id, set: { data, dikemas_kini_pada: sekarang } });

    await catatAudit(tx, {
      organisasiId: params.organisasiId,
      aktorId: params.aktorId,
      tindakan: "tetapan.hadir.simpan",
      sasaran: "tetapan.hadir",
      butiran,
    });
    return [];
  });

  return ralat.length > 0 ? { ok: false, ralat } : { ok: true, tetapan: baharu };
}

/** One error per removed type that any sesi of the organisation, open or closed, still has. The labels travel as values. */
async function jenisMasihDigunakan(
  db: Pick<Db, "select">,
  organisasiId: string,
  dibuang: TetapanHadir["jenisSesi"],
): Promise<RalatTetapan[]> {
  if (dibuang.length === 0) return [];
  const baris = await db
    .select({ jenis: sesiHadir.jenis })
    .from(sesiHadir)
    .where(
      and(
        eq(sesiHadir.organisasi_id, organisasiId),
        inArray(
          sesiHadir.jenis,
          dibuang.map((j) => j.kunci),
        ),
      ),
    );
  const guna = new Set(baris.map((b) => b.jenis));
  return dibuang
    .filter((j) => guna.has(j.kunci))
    .map((j) => ({
      medan: "jenisSesi",
      kunci: kunciRalatTetapanHadir.jenisDiguna,
      nilai: { kunci: j.kunci, labelMs: j.label.ms, labelEn: j.label.en },
    }));
}

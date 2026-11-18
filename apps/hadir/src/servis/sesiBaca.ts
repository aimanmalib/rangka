// Sesi service, read side (R2, R5): the list and one sesi. Every query filters by `organisasi_id`. `senaraiSesi` sweeps
// expired sesi first (the list load is where the lazy close runs); `bacaSesi` never writes. No kod is read or returned.

import { type Gagal, gagal, peranan } from "@rangka/teras";
import { type Db, pastikanPeranan } from "@rangka/teras/pelayan";
import { and, desc, eq, getTableColumns, sql } from "drizzle-orm";
import { jangkaan, type StatusSesi, sesiHadir } from "../db/skema";
import type { Keadaan } from "../domain/keadaan";
import { keadaanSesi, type RekodSesi, tutupLuput } from "./sesiTutup";

export type SesiDenganKeadaan = RekodSesi & { keadaan: Keadaan };

/** A row of the list: the sesi, its effective state and the size of its expected list. */
export type BarisSenarai = SesiDenganKeadaan & { bilJangkaan: number };

export interface ParamSenaraiSesi {
  organisasiId: string;
  aktorId: string;
  sekarang: number;
  /** Only sesi with this stored status (after the sweep it is the effective one, except for a sesi not yet started). */
  status?: StatusSesi;
  /** At most this many rows (newest first); omitted: all. The caller takes it from config. */
  had?: number;
}

/** Sesi of the organisation, newest `mula` first, after sweeping the expired ones. Members only (`RalatAkses` otherwise). */
export async function senaraiSesi(db: Db, p: ParamSenaraiSesi): Promise<BarisSenarai[]> {
  await pastikanPeranan(db, p.organisasiId, p.aktorId, peranan);
  await tutupLuput(db, p.organisasiId, p.sekarang);

  const syarat = [eq(sesiHadir.organisasi_id, p.organisasiId)];
  if (p.status !== undefined) syarat.push(eq(sesiHadir.status, p.status));

  const bil = sql<number>`(SELECT count(*) FROM ${jangkaan} WHERE ${jangkaan.sesi_id} = ${sesiHadir.id} AND ${jangkaan.organisasi_id} = ${sesiHadir.organisasi_id})`;
  const pertanyaan = db
    .select({ ...getTableColumns(sesiHadir), bilJangkaan: bil })
    .from(sesiHadir)
    .where(and(...syarat))
    .orderBy(desc(sesiHadir.mula), desc(sesiHadir.id));
  const baris = p.had === undefined ? await pertanyaan : await pertanyaan.limit(p.had);

  return baris.map((b) => ({ ...b, bilJangkaan: Number(b.bilJangkaan), keadaan: keadaanSesi(b, p.sekarang) }));
}

export interface ParamBacaSesi {
  organisasiId: string;
  aktorId: string;
  sesiId: string;
  sekarang: number;
}

export type HasilBacaSesi = { ok: true; sesi: SesiDenganKeadaan; jangkaan: string[] } | Gagal;

/**
 * One sesi with its effective state and its expected ids (sorted). Read only: a sesi past its length is reported as
 * closed (`tamat`) but stored as it is until a write path or the list sweeps it. Unknown or other-organisation id:
 * `ralat.hadir.tidakDijumpai`.
 */
export async function bacaSesi(db: Pick<Db, "select">, p: ParamBacaSesi): Promise<HasilBacaSesi> {
  await pastikanPeranan(db, p.organisasiId, p.aktorId, peranan);

  const [sesi] = await db
    .select()
    .from(sesiHadir)
    .where(and(eq(sesiHadir.id, p.sesiId), eq(sesiHadir.organisasi_id, p.organisasiId)))
    .limit(1);
  if (sesi === undefined) return gagal("ralat.hadir.tidakDijumpai");

  const ids = await db
    .select({ id: jangkaan.pengguna_id })
    .from(jangkaan)
    .where(and(eq(jangkaan.sesi_id, sesi.id), eq(jangkaan.organisasi_id, p.organisasiId)))
    .orderBy(jangkaan.pengguna_id);
  return { ok: true, sesi: { ...sesi, keadaan: keadaanSesi(sesi, p.sekarang) }, jangkaan: ids.map((r) => r.id) };
}

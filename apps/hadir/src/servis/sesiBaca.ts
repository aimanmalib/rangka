// Sesi service, read side (R2, R5): the list and one sesi. Every query filters by `organisasi_id`. `senaraiSesi` sweeps
// expired sesi first (the list load is where the lazy close runs); `bacaSesi` never writes. No kod is read or returned.

import { type Gagal, gagal } from "@rangka/teras";
import { type Db, pastikanDibenarkan } from "@rangka/teras/pelayan";
import { and, desc, eq, getTableColumns, sql } from "drizzle-orm";
import { jangkaan, type StatusSesi, sesiHadir } from "../db/skema";
import { kebenaran } from "../domain/izin";
import type { Keadaan } from "../domain/keadaan";
import { pastikanIzin, pastikanPemilik, pastikanSebahagian } from "./akses";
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

/**
 * Sesi of the organisation, newest `mula` first, after sweeping the expired ones. Every member may call it. A role without
 * `lihatSenarai` (pengguna) gets only the sesi that are open now and have started, so closed sesi never leave the server
 * for it; `had` then applies after that filter.
 */
export async function senaraiSesi(db: Db, p: ParamSenaraiSesi): Promise<BarisSenarai[]> {
  const peranan = await pastikanDibenarkan(db, p.organisasiId, p.aktorId, () => true);
  const semua = kebenaran(peranan).lihatSenarai;
  await tutupLuput(db, p.organisasiId, p.sekarang);

  const syarat = [eq(sesiHadir.organisasi_id, p.organisasiId)];
  if (p.status !== undefined) syarat.push(eq(sesiHadir.status, p.status));
  if (!semua) syarat.push(eq(sesiHadir.status, "dibuka"));

  const bil = sql<number>`(SELECT count(*) FROM ${jangkaan} WHERE ${jangkaan.sesi_id} = ${sesiHadir.id} AND ${jangkaan.organisasi_id} = ${sesiHadir.organisasi_id})`;
  const pertanyaan = db
    .select({ ...getTableColumns(sesiHadir), bilJangkaan: bil })
    .from(sesiHadir)
    .where(and(...syarat))
    .orderBy(desc(sesiHadir.mula), desc(sesiHadir.id));
  const baris = p.had === undefined || !semua ? await pertanyaan : await pertanyaan.limit(p.had);

  const hasil = baris.map((b) => ({ ...b, bilJangkaan: Number(b.bilJangkaan), keadaan: keadaanSesi(b, p.sekarang) }));
  if (semua) return hasil;
  const terbuka = hasil.filter((b) => b.keadaan.jenis === "dibuka");
  return p.had === undefined ? terbuka : terbuka.slice(0, p.had);
}

export interface ParamBacaSesi {
  organisasiId: string;
  aktorId: string;
  sesiId: string;
  sekarang: number;
}

export type HasilBacaSesi = { ok: true; sesi: SesiDenganKeadaan; jangkaan: string[] } | Gagal;

async function muatSesi(db: Pick<Db, "select">, p: ParamBacaSesi): Promise<HasilBacaSesi> {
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

/**
 * One sesi with its effective state and its expected ids (sorted). Open to every member (the check-in page uses it).
 * Read only: a sesi past its length is reported as closed (`tamat`) but stored as it is until a write path or the list
 * sweeps it. Unknown or other-organisation id: `ralat.hadir.tidakDijumpai`.
 */
export async function bacaSesi(db: Pick<Db, "select">, p: ParamBacaSesi): Promise<HasilBacaSesi> {
  await pastikanIzin(db, p.organisasiId, p.aktorId, "daftarMasuk");
  return muatSesi(db, p);
}

/**
 * The same read for the projector page: the role must have `paparKod` for some sesi (refused before anything is read),
 * and, once the sesi of THIS organisation is found, for this one (staf: only a sesi they opened). An unknown id keeps its
 * `tidakDijumpai` result, so the order matches `bacaDenyut`.
 */
export async function bacaSesiPaparan(db: Pick<Db, "select">, p: ParamBacaSesi): Promise<HasilBacaSesi> {
  const peranan = await pastikanSebahagian(db, p.organisasiId, p.aktorId, "paparKod");
  const hasil = await muatSesi(db, p);
  if (hasil.ok) pastikanPemilik(peranan, p.aktorId, "paparKod", hasil.sesi);
  return hasil;
}

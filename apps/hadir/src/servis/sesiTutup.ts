// Closing a sesi, shared by the sesi service, the check-in service and the projector payload (R2).
// The lazy close of a sesi past its planned length lives here once: a request that sees an expired `dibuka` sesi closes it
// inside its own transaction, with `tamat` = the planned end (not the time of the sweep), and erases its codes.

import { catatAudit, type Db, skema } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { kodTetingkap, sesiHadir } from "../db/skema";
import { type Keadaan, keadaanBerkesan, tamatRancangan } from "../domain/keadaan";

export type RekodSesi = typeof sesiHadir.$inferSelect;

/** What the close helpers need: `Db` and a drizzle transaction both fit. */
export type DbTulis = Pick<Db, "select" | "insert" | "update" | "delete">;

export type SebabTutupDicatat = "manual" | "tamat";

/** Effective state of a stored sesi at `sekarang` (R2), through the pure rule of `domain/keadaan`. */
export function keadaanSesi(sesi: Pick<RekodSesi, "status" | "mula" | "panjang_minit">, sekarang: number): Keadaan {
  return keadaanBerkesan({ status: sesi.status, mula: sesi.mula, panjangMinit: sesi.panjang_minit }, sekarang);
}

/** True when the sesi is stored `dibuka` but `sekarang` is at or past its planned end. */
export function sudahLuput(sesi: Pick<RekodSesi, "status" | "mula" | "panjang_minit">, sekarang: number): boolean {
  const keadaan = keadaanSesi(sesi, sekarang);
  return sesi.status === "dibuka" && keadaan.jenis === "ditutup" && keadaan.sebab === "tamat";
}

/**
 * Close one open sesi: status, `tamat`, erase its codes, one audit entry, all on `tx`. Kehadiran rows stay.
 * Does nothing and returns `false` when the sesi is no longer `dibuka` (the guarded UPDATE matches no row), so a second
 * caller on the same transaction never writes a second audit entry.
 */
async function tutupDalam(
  tx: DbTulis,
  sesi: Pick<RekodSesi, "id" | "organisasi_id">,
  p: { tamat: number; sebab: SebabTutupDicatat; aktorId: string | null },
): Promise<boolean> {
  const diubah = await tx
    .update(sesiHadir)
    .set({ status: "ditutup", tamat: p.tamat })
    .where(
      and(eq(sesiHadir.id, sesi.id), eq(sesiHadir.organisasi_id, sesi.organisasi_id), eq(sesiHadir.status, "dibuka")),
    )
    .returning({ id: sesiHadir.id });
  if (diubah.length === 0) return false;

  await tx
    .delete(kodTetingkap)
    .where(and(eq(kodTetingkap.sesi_id, sesi.id), eq(kodTetingkap.organisasi_id, sesi.organisasi_id)));
  await catatAudit(tx, {
    organisasiId: sesi.organisasi_id,
    aktorId: p.aktorId,
    tindakan: "sesi.tutup",
    sasaran: `sesi:${sesi.id}`,
    butiran: { sebab: p.sebab },
  });
  return true;
}

/** Manual close by `aktorId`: `tamat = max(sekarang, mula)`, so `tamat >= mula` holds even if the clock was set back. */
export function tutupManual(
  tx: DbTulis,
  sesi: Pick<RekodSesi, "id" | "organisasi_id" | "mula">,
  aktorId: string,
  sekarang: number,
): Promise<boolean> {
  return tutupDalam(tx, sesi, { tamat: Math.max(sekarang, sesi.mula), sebab: "manual", aktorId });
}

/**
 * The lazy close of a single sesi that is past its planned length: `tamat = mula + panjang`, audit `sesi.tutup`
 * `{ sebab: "tamat" }` with no actor. Call it on the transaction that found the expired sesi (check-in, projector payload).
 */
export function tutupLuputSatu(
  tx: DbTulis,
  sesi: Pick<RekodSesi, "id" | "organisasi_id" | "mula" | "panjang_minit">,
): Promise<boolean> {
  return tutupDalam(tx, sesi, {
    tamat: tamatRancangan({ mula: sesi.mula, panjangMinit: sesi.panjang_minit }),
    sebab: "tamat",
    aktorId: null,
  });
}

async function cariLuput(db: Pick<Db, "select">, organisasiId: string, sekarang: number): Promise<RekodSesi[]> {
  const terbuka = await db
    .select()
    .from(sesiHadir)
    .where(and(eq(sesiHadir.organisasi_id, organisasiId), eq(sesiHadir.status, "dibuka")));
  return terbuka.filter((s) => sudahLuput(s, sekarang));
}

/**
 * Close every open sesi of the organisation that has reached its planned end (`sekarang >= mula + panjang`). Returns how
 * many were closed. Each gets `tamat` = its planned end, never the time of the sweep. A plain read decides first, so a
 * list load with nothing expired takes no write lock; the write transaction reads again before it closes anything.
 *
 * A demo template (an organisation with a `demo_templat` row) is never swept (J9): its seeded open sesi must stay open,
 * because every demo copy is made from it. The one extra read runs once per list load. Check-in, the projector payload
 * and manual marks close a template sesi lazily as before, through `tutupLuputSatu`.
 */
export async function tutupLuput(db: Db, organisasiId: string, sekarang: number): Promise<number> {
  const [templat] = await db
    .select({ aplikasi: skema.demoTemplat.aplikasi })
    .from(skema.demoTemplat)
    .where(eq(skema.demoTemplat.organisasi_id, organisasiId))
    .limit(1);
  if (templat !== undefined) return 0;
  if ((await cariLuput(db, organisasiId, sekarang)).length === 0) return 0;
  return db.transaction(async (tx) => {
    let bil = 0;
    for (const sesi of await cariLuput(tx, organisasiId, sekarang)) {
      if (await tutupLuputSatu(tx, sesi)) bil += 1;
    }
    return bil;
  });
}

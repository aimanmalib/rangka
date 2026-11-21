// Removal of demo tenants (demo R4, R7). Two entry points over one per-app routine:
//   bersihLuput  the expired demo tenants of ONE app (run on every demo start; reason "luput")
//   bersihSemua  every demo tenant of the registered apps plus the rate-limit counters (reset script; reason "setSemula")
//
// Rules:
// - The WHERE is always on `demo_organisasi` (the demo marker). Nothing selects by slug, so a normal organisation whose
//   slug looks like a demo slug is never touched.
// - An app's rows are deleted by that app's registered `padam`, never from here. A demo tenant of an app without a
//   registered part is left alone (and counted in `tertinggal`), because its RESTRICT foreign keys would block the delete.
// - Order inside one tenant: app rows, then the demo users (their `sesi`, `akaun` and `ahli` go by cascade), then the
//   organisation (its `tetapan`, `audit` and demo markers go by cascade). The app rows go first because Hadir's kehadiran
//   delete trigger is only open while the `demo_organisasi` row still exists (migration 0002).
// - One audit entry `demo.tamat` per app that removed something, written under the TEMPLATE organisation of that app,
//   because audit rows of a deleted tenant cascade away with it. It holds no address, hash or slug.

import { and, eq, inArray, lte, notInArray } from "drizzle-orm";
import { catatAudit } from "../audit";
import type { Db } from "../db/sambung";
import { demoHad, demoOrganisasi, demoPengguna, demoTemplat, organisasi, pengguna } from "../db/skema";
import type { BahagianDemoAplikasi, TxDemo } from "./klon";

/** Why tenants were removed (the `sebab` of the audit entry). */
export type SebabBersih = "luput" | "setSemula";

export interface HasilBersihLuput {
  bil: number;
}

export interface HasilBersihSemua {
  /** Tenants removed, all apps together. */
  bil: number;
  /** Tenants removed per registered app (every registered app has an entry, also 0). */
  ikutAplikasi: Record<string, number>;
  /** Demo tenants that belong to an app without a registered part. Not removed. */
  tertinggal: number;
}

/**
 * Remove the demo tenants of one app inside the caller's transaction: only the expired ones (`batas` = the current
 * instant) or all of them (`batas` = null). Returns how many were removed.
 */
async function sapuAplikasi(
  tx: TxDemo,
  bahagian: BahagianDemoAplikasi,
  sebab: SebabBersih,
  batas: number | null,
): Promise<number> {
  const milikApl = eq(demoOrganisasi.aplikasi, bahagian.aplikasi);
  const baris = await tx
    .select({ id: demoOrganisasi.organisasi_id })
    .from(demoOrganisasi)
    .where(batas === null ? milikApl : and(milikApl, lte(demoOrganisasi.tamat_pada, batas)));
  const ids = baris.map((b) => b.id);
  if (ids.length === 0) return 0;

  await bahagian.padam(tx, ids);

  const penggunaDemo = await tx
    .select({ id: demoPengguna.pengguna_id })
    .from(demoPengguna)
    .where(inArray(demoPengguna.organisasi_id, ids));
  const idPengguna = penggunaDemo.map((p) => p.id);
  if (idPengguna.length > 0) await tx.delete(pengguna).where(inArray(pengguna.id, idPengguna));
  await tx.delete(organisasi).where(inArray(organisasi.id, ids));

  // The audit goes under the template of this app. An app with no template row has nowhere to write it: skip it, the
  // sweep itself still counts (the template row is written by the seed, so this only happens before the first seed).
  const [templat] = await tx
    .select({ organisasiId: demoTemplat.organisasi_id })
    .from(demoTemplat)
    .where(eq(demoTemplat.aplikasi, bahagian.aplikasi))
    .limit(1);
  if (templat !== undefined) {
    await catatAudit(tx, {
      organisasiId: templat.organisasiId,
      aktorId: null,
      tindakan: "demo.tamat",
      sasaran: `demo:${bahagian.aplikasi}`,
      butiran: { aplikasi: bahagian.aplikasi, bil: ids.length, sebab },
    });
  }
  return ids.length;
}

/** Delete the expired demo tenants (`tamat_pada <= sekarang`) of one app, in one write transaction. */
export function bersihLuput(
  db: Db,
  pilihan: { bahagian: BahagianDemoAplikasi; sekarang: number },
): Promise<HasilBersihLuput> {
  return db.transaction((tx) => bersihLuputTx(tx, pilihan));
}

/** The same sweep inside a transaction the caller already holds (the demo start: sweep, cap check, clone in one step). */
export async function bersihLuputTx(
  tx: TxDemo,
  pilihan: { bahagian: BahagianDemoAplikasi; sekarang: number },
): Promise<HasilBersihLuput> {
  return { bil: await sapuAplikasi(tx, pilihan.bahagian, "luput", pilihan.sekarang) };
}

/**
 * Delete every demo tenant of the registered apps, expired or not, and every rate-limit counter, in one write
 * transaction. `sekarang` is accepted so both sweeps take the same options; a full reset does not depend on it.
 */
export function bersihSemua(
  db: Db,
  pilihan: { bahagian: BahagianDemoAplikasi[]; sekarang: number },
): Promise<HasilBersihSemua> {
  return db.transaction(async (tx) => {
    const ikutAplikasi: Record<string, number> = {};
    let jumlah = 0;
    for (const bahagian of pilihan.bahagian) {
      const bil = await sapuAplikasi(tx, bahagian, "setSemula", null);
      ikutAplikasi[bahagian.aplikasi] = bil;
      jumlah += bil;
    }
    const didaftar = pilihan.bahagian.map((b) => b.aplikasi);
    const baki = await tx
      .select({ id: demoOrganisasi.organisasi_id })
      .from(demoOrganisasi)
      .where(didaftar.length === 0 ? undefined : notInArray(demoOrganisasi.aplikasi, didaftar));
    await tx.delete(demoHad);
    return { bil: jumlah, ikutAplikasi, tertinggal: baki.length };
  });
}

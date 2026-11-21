// Rate limit and capacity of the demo start (demo R5). The pure parts are in `hadMurni.ts`.
//
// `semakHad` is one write transaction: upsert the counter of (key, window) and read the new value back, so two
// starts never see the same number, in this process (the per-file queue of `sambungDb`) or in another (SQLite lock).
// Old windows are NOT deleted here: the sweep (`bersihSemua`) removes `demo_had` rows. A refused start still counts.
// No address and no hash goes to the audit log; the key lives only in `demo_had`.

import { and, count, eq, gt, sql } from "drizzle-orm";
import { catatAudit, type DbSelect } from "../audit";
import type { Db } from "../db/sambung";
import { demoHad, demoOrganisasi } from "../db/skema";
import { kunciHad, minitTinggal, tetingkapHad } from "./hadMurni";

export interface PilihanSemakHad {
  /** Key of the hash (`RANGKA_DEMO_RAHSIA`). Never logged, never stored. */
  rahsia: string;
  /** Shortest secret allowed (`hadDemoLalai.rahsiaPanjangMin`); a shorter one throws. Passed in, teras does not read the settings. */
  rahsiaPanjangMin: number;
  aplikasi: string;
  /** Client address as resolved by `ipKlien`. Only hashed. */
  ip: string;
  /** The current instant in epoch ms (injected). */
  sekarang: number;
  /** N starts per window of M minutes (demo settings `had`). */
  had: { permulaan: number; tetingkapMinit: number };
  /** Organisation under which the one `demo.had` audit entry of a window is written (the template of the app). */
  templatOrgId: string;
}

export type HasilHad = { jenis: "ok" } | { jenis: "had"; minit: number };

/**
 * Count one start attempt (a reuse counts too). `ok` while the count of the window is at most N; otherwise `had` with the
 * minutes to wait. The first refusal of a window (count N + 1) appends one `demo.had` audit entry, nothing more.
 */
export async function semakHad(db: Db, p: PilihanSemakHad): Promise<HasilHad> {
  if (p.rahsia.length < p.rahsiaPanjangMin) {
    throw new Error(`demo rate limit: the secret is shorter than ${p.rahsiaPanjangMin} characters`);
  }
  const kunci = kunciHad(p.rahsia, p.aplikasi, p.ip);
  const tetingkap = tetingkapHad(p.sekarang, p.had.tetingkapMinit);

  return db.transaction(async (tx) => {
    const [baris] = await tx
      .insert(demoHad)
      .values({ kunci, tetingkap, bil: 1 })
      .onConflictDoUpdate({ target: [demoHad.kunci, demoHad.tetingkap], set: { bil: sql`${demoHad.bil} + 1` } })
      .returning({ bil: demoHad.bil });
    if (baris === undefined) throw new Error("demo rate limit: the counter write returned no row");

    if (baris.bil <= p.had.permulaan) return { jenis: "ok" } as const;
    if (baris.bil === p.had.permulaan + 1) {
      await catatAudit(tx, {
        organisasiId: p.templatOrgId,
        aktorId: null,
        tindakan: "demo.had",
        sasaran: `demo:${p.aplikasi}`,
        butiran: { aplikasi: p.aplikasi },
      });
    }
    return { jenis: "had", minit: minitTinggal(p.sekarang, p.had.tetingkapMinit) } as const;
  });
}

export type HasilPenuh = { jenis: "ok" } | { jenis: "penuh" };

/**
 * `penuh` when the live demo tenants of the app (`tamat_pada > sekarang`) have reached `bilTenanMaks`. Call it inside the
 * start transaction, after the sweep and before the clone, so the count and the insert are one write step.
 */
export async function semakPenuh(
  tx: DbSelect,
  p: { aplikasi: string; sekarang: number; bilTenanMaks: number },
): Promise<HasilPenuh> {
  const [baris] = await tx
    .select({ bil: count() })
    .from(demoOrganisasi)
    .where(and(eq(demoOrganisasi.aplikasi, p.aplikasi), gt(demoOrganisasi.tamat_pada, p.sekarang)));
  return (baris?.bil ?? 0) >= p.bilTenanMaks ? { jenis: "penuh" } : { jenis: "ok" };
}

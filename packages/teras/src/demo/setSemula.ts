// Reset of the demo (demo R7): remove every demo tenant, run the idempotent seeds, make sure each app's template row
// exists, and note the reset in the audit log. Teras does not import apps: the seeds are injected as `semai`, the app
// parts as `bahagian`.

import { eq } from "drizzle-orm";
import { catatAudit } from "../audit";
import type { Db } from "../db/sambung";
import { demoTemplat, organisasi } from "../db/skema";
import { bersihSemua } from "./bersih";
import type { BahagianDemoAplikasi } from "./klon";

/** The template organisation of one app: the `aplikasi` value of its `demo_templat` row and the slug of the organisation. */
export interface TemplatDemo {
  aplikasi: string;
  slug: string;
}

export interface PilihanSetSemula {
  bahagian: BahagianDemoAplikasi[];
  /** The injected current instant (epoch ms): the seed instant written to a `demo_templat` row that is absent. */
  sekarang: number;
  /**
   * Runs the existing idempotent seeds (teras first, then the apps). Must leave every template organisation in place.
   * `saatSemai(aplikasi)` is the instant the seed of that app must run at: the `disemai_pada` of its template row when
   * the row already exists, otherwise `sekarang` (which then becomes `disemai_pada`). So rows the seed adds to an
   * existing template sit where the clone expects them, relative to the template's anchor. `sekarang` is the reset's own
   * instant, for a seed that must run at the reset time whatever the template row says.
   */
  semai: (db: Db, saatSemai: (aplikasi: string) => number, sekarang: number) => Promise<void>;
  templat: TemplatDemo[];
}

export interface HasilSetSemula {
  bil: number;
  ikutAplikasi: Record<string, number>;
  tertinggal: number;
}

/**
 * Reset: `bersihSemua`, then `semai`, then per template insert `demo_templat` only when absent and append one audit
 * entry `demo.setSemula` under the template organisation. Throws a plain error when a template organisation is missing
 * after the seed. Running it again from the state it leaves changes no table except `audit`.
 */
export async function setSemulaDemo(db: Db, pilihan: PilihanSetSemula): Promise<HasilSetSemula> {
  const hasil = await bersihSemua(db, { bahagian: pilihan.bahagian, sekarang: pilihan.sekarang });
  const sedia = new Map(
    (await db.select({ aplikasi: demoTemplat.aplikasi, disemai: demoTemplat.disemai_pada }).from(demoTemplat)).map(
      (r) => [r.aplikasi, r.disemai] as const,
    ),
  );
  await pilihan.semai(db, (aplikasi) => sedia.get(aplikasi) ?? pilihan.sekarang, pilihan.sekarang);

  for (const t of pilihan.templat) {
    const [org] = await db.select({ id: organisasi.id }).from(organisasi).where(eq(organisasi.slug, t.slug)).limit(1);
    if (org === undefined) {
      throw new Error(`Demo template organisation of "${t.aplikasi}" is missing after the seed`);
    }
    await db.transaction(async (tx) => {
      await tx
        .insert(demoTemplat)
        .values({ aplikasi: t.aplikasi, organisasi_id: org.id, disemai_pada: pilihan.sekarang })
        .onConflictDoNothing();
      await catatAudit(tx, {
        organisasiId: org.id,
        aktorId: null,
        tindakan: "demo.setSemula",
        sasaran: `demo:${t.aplikasi}`,
        butiran: { bilTenan: hasil.ikutAplikasi[t.aplikasi] ?? 0 },
      });
    });
  }
  return hasil;
}

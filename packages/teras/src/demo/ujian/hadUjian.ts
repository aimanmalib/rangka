// Helpers of the rate-limit and cap tests (demo task 11). Tests only. Invented values only.
// No default of the demo settings is used: every test passes its own small N, M and cap.

import { eq } from "drizzle-orm";
import type { Db } from "../../db/sambung";
import { audit, demoHad, demoOrganisasi, organisasi } from "../../db/skema";
import { buatOrganisasi, dbUjian } from "../../db/ujian";
import { type HasilHad, type PilihanSemakHad, semakHad } from "../had";
import type { TxDemo } from "../klon";

/** A secret for the hash and the minimum a test enforces; the real minimum lives in `demo.lalai.json`. */
export const rahsiaHadUjian = "rahsia-had-ujian-0123456789";
export const rahsiaPanjangMinUjian = 16;

export const idTemplatHad = "templat-had";

/** A fresh in-memory database holding one organisation that plays the template (the home of the audit entries). */
export async function sediaHadUjian(): Promise<Db> {
  const db = await dbUjian();
  await buatOrganisasi(db, idTemplatHad, "templat-had");
  return db;
}

/** One start attempt with the test secret and the template of `sediaHadUjian`. */
export function mulaHad(
  db: Db,
  p: {
    aplikasi: string;
    ip: string;
    sekarang: number;
    had: PilihanSemakHad["had"];
    rahsia?: string;
  },
): Promise<HasilHad> {
  return semakHad(db, {
    rahsia: p.rahsia ?? rahsiaHadUjian,
    rahsiaPanjangMin: rahsiaPanjangMinUjian,
    aplikasi: p.aplikasi,
    ip: p.ip,
    sekarang: p.sekarang,
    had: p.had,
    templatOrgId: idTemplatHad,
  });
}

/** Every `demo.had` audit row. */
export async function auditHad(db: Db) {
  return db.select().from(audit).where(eq(audit.tindakan, "demo.had"));
}

/** Every counter row. */
export function barisHad(db: Db) {
  return db.select().from(demoHad);
}

/** A live-or-expired demo tenant row (organisation + marker) of an app, inside a transaction. */
export async function tambahTenanHad(
  tx: TxDemo,
  p: { id: string; aplikasi: string; dicipta: number; tamat: number },
): Promise<void> {
  await tx.insert(organisasi).values({ id: p.id, slug: `demo-${p.id}`, nama: `Tenan ${p.id}` });
  await tx
    .insert(demoOrganisasi)
    .values({ organisasi_id: p.id, aplikasi: p.aplikasi, dicipta_pada: p.dicipta, tamat_pada: p.tamat });
}

// Removal of the Hadir rows of demo organisations (demo R4, used by the sweep of task 8). Children first, because the
// tables reference `sesi_hadir` with RESTRICT. The organisations are chosen by id only; nothing selects by slug.
//
// Deleting a non-manual kehadiran is normally refused by the trigger `kehadiran_padam_manual_sahaja`. Migration
// `0002_pemicu-demo` lets it through only for a sesi of an organisation present in `demo_organisasi`, so the caller must
// run this before it deletes the `demo_organisasi` marker (the sweep deletes the organisation last).

import type { TxDemo } from "@rangka/teras/pelayan";
import { inArray } from "drizzle-orm";
import { cubaanKod, jangkaan, kehadiran, kodTetingkap, sesiHadir, tetapanHadir } from "../db/skema";

/** Delete kehadiran, jangkaan, codes, wrong-attempt counters, sesi and the Hadir settings of these organisations. */
export async function padamHadir(tx: TxDemo, organisasiIds: string[]): Promise<void> {
  if (organisasiIds.length === 0) return;
  await tx.delete(kehadiran).where(inArray(kehadiran.organisasi_id, organisasiIds));
  await tx.delete(jangkaan).where(inArray(jangkaan.organisasi_id, organisasiIds));
  await tx.delete(kodTetingkap).where(inArray(kodTetingkap.organisasi_id, organisasiIds));
  await tx.delete(cubaanKod).where(inArray(cubaanKod.organisasi_id, organisasiIds));
  await tx.delete(sesiHadir).where(inArray(sesiHadir.organisasi_id, organisasiIds));
  await tx.delete(tetapanHadir).where(inArray(tetapanHadir.organisasi_id, organisasiIds));
}

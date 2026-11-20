// Removal of the Tempah rows of demo organisations (demo R4, used by the sweep of task 8). Children first, because the
// tables reference each other with RESTRICT. The organisations are chosen by id only; nothing selects by slug.

import type { TxDemo } from "@rangka/teras/pelayan";
import { inArray } from "drizzle-orm";
import { sumber, tempahan, tetapanTempah } from "../db/skema";

/** Delete tempahan, sumber and the Tempah settings of these organisations. The organisations themselves stay. */
export async function padamTempah(tx: TxDemo, organisasiIds: string[]): Promise<void> {
  if (organisasiIds.length === 0) return;
  await tx.delete(tempahan).where(inArray(tempahan.organisasi_id, organisasiIds));
  await tx.delete(sumber).where(inArray(sumber.organisasi_id, organisasiIds));
  await tx.delete(tetapanTempah).where(inArray(tetapanTempah.organisasi_id, organisasiIds));
}

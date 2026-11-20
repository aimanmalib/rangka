// Fixture of the demo tests: the template organisation of Tempah, seeded by the REAL seeds (the teras seed for the
// organisation and its members, `semaiTempah` for the sumber and tempahan), never by raw inserts. Tests only.

import type { Db } from "@rangka/teras/pelayan";
import { semaiTemplatTeras, type TemplatDisemai } from "@rangka/teras/ujian/demo";
import benihMentah from "../../../benih.json" with { type: "json" };
import { semaiTempah, skemaBenihTempah } from "../../benih/benih";

/** Value of `demo_templat.aplikasi` for Tempah. */
export const aplikasiTemplatTempah = "tempah";

/**
 * Seed the template of Tempah into `db` (teras and Tempah migrations applied) and write its `demo_templat` row.
 * `sekarang` is the injected seed instant in epoch ms. Idempotent: a second call adds nothing and returns the
 * seed instant of the first call.
 */
export async function semaiTemplatTempah(db: Db, sekarang: number): Promise<TemplatDisemai> {
  const data = skemaBenihTempah.parse(benihMentah);
  const templat = await semaiTemplatTeras(db, { aplikasi: aplikasiTemplatTempah, slug: data.organisasi, sekarang });
  await semaiTempah(db, data, new Date(sekarang));
  return templat;
}

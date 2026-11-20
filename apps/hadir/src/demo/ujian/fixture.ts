// Fixture of the demo tests: the template organisation of Hadir, seeded by the REAL seeds (the teras seed for the
// organisation and its members, `semaiHadir` for the sesi and check-ins), never by raw inserts. Tests only.

import type { Db } from "@rangka/teras/pelayan";
import { semaiTemplatTeras, type TemplatDisemai } from "@rangka/teras/ujian/demo";
import benihMentah from "../../../benih.json" with { type: "json" };
import { semaiHadir, skemaBenihHadir } from "../../benih/benih";

/** Value of `demo_templat.aplikasi` for Hadir. */
export const aplikasiTemplatHadir = "hadir";

/**
 * Seed the template of Hadir into `db` (teras and Hadir migrations applied) and write its `demo_templat` row.
 * `sekarang` is the injected seed instant in epoch ms. Idempotent: a second call adds nothing and returns the
 * seed instant of the first call. The seed types the stored codes itself and never returns or prints one.
 */
export async function semaiTemplatHadir(db: Db, sekarang: number): Promise<TemplatDisemai> {
  const data = skemaBenihHadir.parse(benihMentah);
  const templat = await semaiTemplatTeras(db, { aplikasi: aplikasiTemplatHadir, slug: data.organisasi, sekarang });
  await semaiHadir(db, data, sekarang);
  return templat;
}

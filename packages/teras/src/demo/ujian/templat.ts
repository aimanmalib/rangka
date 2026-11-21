// Seeds the demo template organisation for tests: the teras seed (real `semai`, real `benih.json`) restricted to one
// organisation, then the `demo_templat` marker of an app. Tests only. Apps call it from their own fixtures and then run
// their own seed function on top, so the template is built by the real seeds and never by raw inserts.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { ciptaAuth } from "../../auth/ciptaAuth";
import { semai, skemaBenih } from "../../benih/benih";
import type { Db } from "../../db/sambung";
import { demoTemplat, organisasi } from "../../db/skema";

// Test-only secret for the sign-up calls of the seed (at least 32 characters). Not a real secret.
const RAHSIA_UJIAN = "demo-fixture-secret-0000000000000000000000";
const FAIL_BENIH = fileURLToPath(new URL("../../../benih.json", import.meta.url));

export interface TemplatDisemai {
  organisasiId: string;
  slug: string;
  /** The seed instant stored in `demo_templat` (epoch ms). A second call keeps the first one. */
  disemaiPada: number;
}

/**
 * Seed organisation `slug` of the teras `benih.json` (without the jury account) and write the `demo_templat` row of
 * `aplikasi` when it is absent. Idempotent. `sekarang` is the injected seed instant (epoch ms).
 */
export async function semaiTemplatTeras(
  db: Db,
  pilihan: { aplikasi: string; slug: string; sekarang: number },
): Promise<TemplatDisemai> {
  const { aplikasi, slug, sekarang } = pilihan;
  const benih = skemaBenih.parse(JSON.parse(readFileSync(FAIL_BENIH, "utf-8")));
  const org = benih.organisasi.find((o) => o.slug === slug);
  if (org === undefined) throw new Error(`Template organisation "${slug}" is not in the teras benih.json`);

  // daftarAwam: true because this private instance seeds accounts on the server, never via the HTTP endpoint
  const auth = ciptaAuth(db, { rahsia: RAHSIA_UJIAN, urlAsas: "http://localhost:3000", daftarAwam: true });
  await semai(db, auth, { kataLaluanDemo: benih.kataLaluanDemo, organisasi: [org] });

  const [baris] = await db.select({ id: organisasi.id }).from(organisasi).where(eq(organisasi.slug, slug)).limit(1);
  if (baris === undefined) throw new Error(`Template organisation "${slug}" was not created`);
  await db
    .insert(demoTemplat)
    .values({ aplikasi, organisasi_id: baris.id, disemai_pada: sekarang })
    .onConflictDoNothing();
  const [templat] = await db
    .select({ disemai_pada: demoTemplat.disemai_pada })
    .from(demoTemplat)
    .where(eq(demoTemplat.aplikasi, aplikasi))
    .limit(1);
  if (templat === undefined) throw new Error(`demo_templat row of "${aplikasi}" is missing`);
  return { organisasiId: baris.id, slug, disemaiPada: templat.disemai_pada };
}

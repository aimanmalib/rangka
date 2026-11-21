// SERVER-ONLY. The database part of `muatKonteksOrg`, free of next/*, so it is testable against a real database.
// One place decides what a request to /<locale>/o/<slug> may see, for every app.

import type { Db } from "@rangka/teras/pelayan";
import { bacaTetapan, organisasiIkutSlug, perananAhli, tenanDemoLuput } from "@rangka/teras/pelayan";
import type { KonteksOrg, PenggunaSesi } from "./pelayan";

/**
 * The context of a signed-in user for the organisation `slug` at the instant `sekarang` (epoch ms).
 * An expired demo tenant (a `demo_organisasi` row with `tamat_pada <= sekarang`) is "not found" for everybody, its own
 * demo user included, exactly like an unknown slug, even before the sweep has deleted it (demo R4). The expiry is read
 * from the marker table; a slug pattern never decides. A non-demo organisation is unaffected.
 */
export async function cariKonteksOrg(
  db: Db,
  pengguna: PenggunaSesi,
  slug: string,
  sekarang: number,
): Promise<KonteksOrg> {
  const org = await organisasiIkutSlug(db, slug);
  if (org === null || (await tenanDemoLuput(db, org.id, sekarang))) return { jenis: "tiada-org" };

  const peranan = await perananAhli(db, org.id, pengguna.id);
  if (peranan === null) return { jenis: "tiada-akses", pengguna };

  const tetapan = await bacaTetapan(db, org.id);
  return { jenis: "ok", pengguna, organisasi: org, peranan, tetapan };
}

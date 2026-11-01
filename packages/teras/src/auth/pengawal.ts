// packages/teras/src/auth/pengawal.ts
// Server-only — do not import from client bundles.
// Organisation lookup and role guard returning discriminated results
// (never throws for expected "no access" cases).

import { eq } from "drizzle-orm";
import { perananAhli } from "../akses";
import type { Db } from "../db/sambung";
import { organisasi } from "../db/skema";
import type { Peranan } from "../peranan";

// ---------------------------------------------------------------------------
// Result type returned by pengawalPeranan
// ---------------------------------------------------------------------------

export type HasilPengawal =
  | { jenis: "ok"; organisasi: { id: string; slug: string; nama: string }; peranan: Peranan }
  | { jenis: "tiada-org" }
  | { jenis: "belum-masuk" }
  | { jenis: "tiada-akses"; kunci: "ralat.tiadaAkses" };

// ---------------------------------------------------------------------------
// organisasiIkutSlug — look up an organisation by its slug
// Returns the org record or null if not found.
// ---------------------------------------------------------------------------

export async function organisasiIkutSlug(
  db: Pick<Db, "select">,
  slug: string,
): Promise<{ id: string; slug: string; nama: string } | null> {
  const baris = await db
    .select({ id: organisasi.id, slug: organisasi.slug, nama: organisasi.nama })
    .from(organisasi)
    .where(eq(organisasi.slug, slug))
    .limit(1);

  const baris0 = baris[0];
  return baris0 ?? null;
}

// ---------------------------------------------------------------------------
// pengawalPeranan — role guard that never throws
//
// Returns:
//   { jenis: "ok" }          — user is authenticated and has an allowed role
//   { jenis: "tiada-org" }   — no organisation found for the slug
//   { jenis: "belum-masuk" } — penggunaId is null (unauthenticated)
//   { jenis: "tiada-akses" } — authenticated but not a member / wrong role
// ---------------------------------------------------------------------------

export async function pengawalPeranan(
  db: Pick<Db, "select">,
  params: {
    penggunaId: string | null;
    slug: string;
    dibenarkan: readonly Peranan[];
  },
): Promise<HasilPengawal> {
  // 1. Check authentication
  if (params.penggunaId === null) {
    return { jenis: "belum-masuk" };
  }

  // 2. Look up organisation
  const org = await organisasiIkutSlug(db, params.slug);
  if (org === null) {
    return { jenis: "tiada-org" };
  }

  // 3. Check membership and role
  const peranan = await perananAhli(db, org.id, params.penggunaId);

  if (peranan === null || !params.dibenarkan.includes(peranan)) {
    return { jenis: "tiada-akses", kunci: "ralat.tiadaAkses" };
  }

  return { jenis: "ok", organisasi: org, peranan };
}

// packages/teras/src/auth/organisasiPengguna.ts
// Server-only. Every organisation a user belongs to, with the user's role there.

import { asc, eq, sql } from "drizzle-orm";
import type { Db } from "../db/sambung";
import { ahli, organisasi } from "../db/skema";
import type { Peranan } from "../peranan";

export interface OrganisasiPengguna {
  slug: string;
  nama: string;
  peranan: Peranan;
}

/**
 * Organisations the user is a member of, ordered by name (case-insensitive,
 * slug as tie-breaker). Returns [] for a user with no memberships.
 */
export async function organisasiPengguna(db: Pick<Db, "select">, penggunaId: string): Promise<OrganisasiPengguna[]> {
  return db
    .select({ slug: organisasi.slug, nama: organisasi.nama, peranan: ahli.peranan })
    .from(ahli)
    .innerJoin(organisasi, eq(ahli.organisasi_id, organisasi.id))
    .where(eq(ahli.pengguna_id, penggunaId))
    .orderBy(asc(sql`${organisasi.nama} collate nocase`), asc(organisasi.slug));
}

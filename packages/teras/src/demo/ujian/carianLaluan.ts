// Row lookups of the mounted start-route tests (demo task 14). Tests only. They live in teras because the DB queries
// belong here: `@rangka/aplikasi` does HTTP and session work and has no `drizzle-orm` dependency.

import { eq } from "drizzle-orm";
import type { Db } from "../../db/sambung";
import { ahli, demoOrganisasi, demoTemplat, organisasi, pengguna } from "../../db/skema";

/** The organisation with this slug, or undefined. */
export async function orgIkutSlugUji(db: Db, slug: string) {
  const [org] = await db.select().from(organisasi).where(eq(organisasi.slug, slug));
  return org;
}

/** The `demo_organisasi` marker row of the organisation with this slug, or undefined. */
export async function tandaDemoIkutSlugUji(db: Db, slug: string) {
  const org = await orgIkutSlugUji(db, slug);
  const [tanda] = await db
    .select()
    .from(demoOrganisasi)
    .where(eq(demoOrganisasi.organisasi_id, org?.id ?? ""));
  return tanda;
}

/** Moves `tamat_pada` of the tenant with this slug to `tamat` (ms) and changes nothing else. */
export async function tetapkanTamatDemoUji(db: Db, slug: string, tamat: number): Promise<void> {
  const org = await orgIkutSlugUji(db, slug);
  await db
    .update(demoOrganisasi)
    .set({ tamat_pada: tamat })
    .where(eq(demoOrganisasi.organisasi_id, org?.id ?? ""));
}

/** The template organisation of an app and its first member as a plain user (id, name, email). */
export async function templatDanAhliUji(db: Db, aplikasi: string) {
  const [templat] = await db.select().from(demoTemplat).where(eq(demoTemplat.aplikasi, aplikasi));
  const [org] = await db
    .select()
    .from(organisasi)
    .where(eq(organisasi.id, templat?.organisasi_id ?? ""));
  const [anggota] = await db
    .select()
    .from(ahli)
    .where(eq(ahli.organisasi_id, org?.id ?? ""));
  const [orang] = await db
    .select()
    .from(pengguna)
    .where(eq(pengguna.id, anggota?.pengguna_id ?? ""));
  return {
    slug: org?.slug ?? "",
    pengguna: { id: orang?.id ?? "", name: orang?.name ?? "", email: orang?.email ?? "" },
  };
}

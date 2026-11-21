import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Auth } from "../auth/ciptaAuth";
import type { Db } from "../db/sambung";
import { ahli, organisasi, pengguna, tetapan } from "../db/skema";
import { skemaTetapan, tetapanLalai } from "../tetapan/skema";

// ---------------------------------------------------------------------------
// Schema for benih.json
// ---------------------------------------------------------------------------

const skemaAhli = z.object({
  nama: z.string().min(1),
  emel: z.string().email(),
  peranan: z.enum(["pentadbir", "staf", "pengguna"]),
});

const skemaOrganisasi = z.object({
  slug: z.string().min(1),
  nama: z.string().min(1),
  tetapan: skemaTetapan.partial().optional(),
  ahli: z.array(skemaAhli),
});

export const skemaBenih = z.object({
  kataLaluanDemo: z.string().min(8),
  organisasi: z.array(skemaOrganisasi),
  juri: z.array(skemaAhli).optional(),
});

export type Benih = z.infer<typeof skemaBenih>;

export interface HasilSemai {
  organisasi: number;
  pengguna: number;
  ahli: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function pastikanOrganisasi(
  db: Db,
  org: { slug: string; nama: string },
): Promise<{ id: string; baharu: boolean }> {
  const rows = await db.select({ id: organisasi.id }).from(organisasi).where(eq(organisasi.slug, org.slug)).limit(1);
  const existing = rows[0];
  if (existing !== undefined) return { id: existing.id, baharu: false };
  const id = randomUUID();
  await db.insert(organisasi).values({ id, slug: org.slug, nama: org.nama });
  return { id, baharu: true };
}

async function pastikanPengguna(
  db: Db,
  auth: Auth,
  { nama, emel }: { nama: string; emel: string },
  kataLaluan: string,
): Promise<{ id: string; baharu: boolean }> {
  const rows = await db.select({ id: pengguna.id }).from(pengguna).where(eq(pengguna.email, emel)).limit(1);
  const existing = rows[0];
  if (existing !== undefined) return { id: existing.id, baharu: false };
  const result = await auth.api.signUpEmail({ body: { name: nama, email: emel, password: kataLaluan } });
  if (!result.user?.id) throw new Error(`Gagal membuat pengguna: ${emel}`);
  return { id: result.user.id, baharu: true };
}

async function pastikanAhli(
  db: Db,
  orgId: string,
  penggunaId: string,
  peranan: "pentadbir" | "staf" | "pengguna",
): Promise<boolean> {
  const inserted = await db
    .insert(ahli)
    .values({ organisasi_id: orgId, pengguna_id: penggunaId, peranan })
    .onConflictDoNothing()
    .returning();
  return inserted.length > 0;
}

// ---------------------------------------------------------------------------
// semai — idempotent seed function
// ---------------------------------------------------------------------------

export async function semai(db: Db, auth: Auth, data: Benih): Promise<HasilSemai> {
  skemaBenih.parse(data);

  let organisasiDibuat = 0;
  let penggunaDibuat = 0;
  let ahliDibuat = 0;

  for (const orgData of data.organisasi) {
    // Validate + merge tetapan before any writes
    const override = orgData.tetapan ?? {};
    const gabung = {
      ...tetapanLalai,
      ...override,
      tajuk: { ...tetapanLalai.tajuk, ...(override.tajuk ?? {}) },
      subtajuk: { ...tetapanLalai.subtajuk, ...(override.subtajuk ?? {}) },
      waktuOperasi: { ...tetapanLalai.waktuOperasi, ...(override.waktuOperasi ?? {}) },
    };
    const hasil = skemaTetapan.safeParse(gabung);
    if (!hasil.success) {
      const issues = hasil.error.issues.map((i) => i.message).join(", ");
      throw new Error(`Ralat tetapan benih tidak sah untuk "${orgData.slug}": ${issues}`);
    }
    const tetapanSah = hasil.data;

    const { id: orgId, baharu: orgBaharu } = await pastikanOrganisasi(db, orgData);
    if (orgBaharu) organisasiDibuat++;

    await db
      .insert(tetapan)
      .values({ organisasi_id: orgId, data: tetapanSah as Record<string, unknown>, dikemas_kini_pada: new Date() })
      .onConflictDoUpdate({
        target: tetapan.organisasi_id,
        set: { data: tetapanSah as Record<string, unknown>, dikemas_kini_pada: new Date() },
        // `data` is JSON text in both places, so compare the text: only a real change moves the timestamp.
        setWhere: sql`${tetapan.data} IS NOT excluded.data`,
      });

    for (const ahliData of orgData.ahli) {
      const { id: pgId, baharu: pgBaharu } = await pastikanPengguna(
        db,
        auth,
        { nama: ahliData.nama, emel: ahliData.emel },
        data.kataLaluanDemo,
      );
      if (pgBaharu) penggunaDibuat++;
      if (await pastikanAhli(db, orgId, pgId, ahliData.peranan)) ahliDibuat++;
    }
  }

  for (const juriData of data.juri ?? []) {
    const { id: pgId, baharu: pgBaharu } = await pastikanPengguna(
      db,
      auth,
      { nama: juriData.nama, emel: juriData.emel },
      data.kataLaluanDemo,
    );
    if (pgBaharu) penggunaDibuat++;
    for (const orgData of data.organisasi) {
      const orgRows = await db
        .select({ id: organisasi.id })
        .from(organisasi)
        .where(eq(organisasi.slug, orgData.slug))
        .limit(1);
      const org = orgRows[0];
      if (org !== undefined && (await pastikanAhli(db, org.id, pgId, juriData.peranan))) ahliDibuat++;
    }
  }

  return { organisasi: organisasiDibuat, pengguna: penggunaDibuat, ahli: ahliDibuat };
}

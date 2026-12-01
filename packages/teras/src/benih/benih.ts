import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Auth } from "../auth/ciptaAuth";
import type { Db } from "../db/sambung";
import { ahli, akaun, organisasi, pengguna, sesi, tetapan } from "../db/skema";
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
  /** Existing users whose credential password was replaced to match the seed password. */
  kataDitukar: number;
}

const PANJANG_MIN_KATA_BENIH = 24;

/**
 * The password given to every seeded user: `RANGKA_KATA_BENIH` when set and not empty, otherwise the
 * `kataLaluanDemo` of `benih.json`. Production sets `RANGKA_KATA_BENIH` in the server secrets file; the file value
 * is public and for a developer machine only. A set value under 24 characters throws (the message never holds it).
 */
export function kataLaluanBenih(data: Benih, env: Record<string, string | undefined> = process.env): string {
  const nilai = env.RANGKA_KATA_BENIH;
  if (nilai === undefined || nilai === "") return data.kataLaluanDemo;
  if (nilai.length < PANJANG_MIN_KATA_BENIH) {
    throw new Error(`RANGKA_KATA_BENIH must be at least ${PANJANG_MIN_KATA_BENIH} characters.`);
  }
  return nilai;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function pastikanOrganisasi(
  db: Db,
  org: { slug: string; nama: string },
): Promise<{ id: string; baharu: boolean }> {
  const rows = await db
    .select({ id: organisasi.id, nama: organisasi.nama })
    .from(organisasi)
    .where(eq(organisasi.slug, org.slug))
    .limit(1);
  const existing = rows[0];
  if (existing !== undefined) {
    // An edited name goes back to the file value; an unchanged one is not written.
    if (existing.nama !== org.nama) {
      await db.update(organisasi).set({ nama: org.nama }).where(eq(organisasi.id, existing.id));
    }
    return { id: existing.id, baharu: false };
  }
  const id = randomUUID();
  await db.insert(organisasi).values({ id, slug: org.slug, nama: org.nama });
  return { id, baharu: true };
}

async function pastikanPengguna(
  db: Db,
  auth: Auth,
  { nama, emel }: { nama: string; emel: string },
  kataLaluan: string,
): Promise<{ id: string; baharu: boolean; ditukar: boolean }> {
  const rows = await db.select({ id: pengguna.id }).from(pengguna).where(eq(pengguna.email, emel)).limit(1);
  const existing = rows[0];
  if (existing !== undefined) {
    return { id: existing.id, baharu: false, ditukar: await selaraskanKataLaluan(db, auth, existing.id, kataLaluan) };
  }
  const result = await auth.api.signUpEmail({ body: { name: nama, email: emel, password: kataLaluan } });
  if (!result.user?.id) throw new Error(`Gagal membuat pengguna: ${emel}`);
  return { id: result.user.id, baharu: true, ditukar: false };
}

/**
 * Make the credential password of an existing user equal `kataLaluan`. A match writes nothing. Otherwise the new hash
 * is written (the credential row is created when the user has none) and every login session of the user is deleted.
 * Uses better-auth's own hasher; the password and the hash are never logged. Returns true when it replaced one.
 */
async function selaraskanKataLaluan(db: Db, auth: Auth, penggunaId: string, kataLaluan: string): Promise<boolean> {
  const ctx = await auth.$context;
  const baris = (
    await db
      .select({ id: akaun.id, password: akaun.password })
      .from(akaun)
      .where(and(eq(akaun.userId, penggunaId), eq(akaun.providerId, "credential")))
      .limit(1)
  )[0];
  if (baris?.password && (await ctx.password.verify({ hash: baris.password, password: kataLaluan }))) return false;

  const hash = await ctx.password.hash(kataLaluan);
  const kini = new Date();
  if (baris === undefined) {
    await db.insert(akaun).values({
      id: randomUUID(),
      accountId: penggunaId,
      providerId: "credential",
      userId: penggunaId,
      password: hash,
      createdAt: kini,
      updatedAt: kini,
    });
  } else {
    await db.update(akaun).set({ password: hash, updatedAt: kini }).where(eq(akaun.id, baris.id));
  }
  await db.delete(sesi).where(eq(sesi.userId, penggunaId));
  return true;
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

/**
 * `pilihan.kataLaluan` is the password of every seeded user (callers pass `kataLaluanBenih(data)`); without it the
 * `kataLaluanDemo` of the file is used, which is right for tests and a developer machine only.
 */
export async function semai(
  db: Db,
  auth: Auth,
  data: Benih,
  pilihan: { kataLaluan?: string } = {},
): Promise<HasilSemai> {
  skemaBenih.parse(data);
  const kataLaluan = pilihan.kataLaluan ?? data.kataLaluanDemo;

  let kataDitukar = 0;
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
      const {
        id: pgId,
        baharu: pgBaharu,
        ditukar,
      } = await pastikanPengguna(db, auth, { nama: ahliData.nama, emel: ahliData.emel }, kataLaluan);
      if (pgBaharu) penggunaDibuat++;
      if (ditukar) kataDitukar++;
      if (await pastikanAhli(db, orgId, pgId, ahliData.peranan)) ahliDibuat++;
    }
  }

  for (const juriData of data.juri ?? []) {
    const {
      id: pgId,
      baharu: pgBaharu,
      ditukar,
    } = await pastikanPengguna(db, auth, { nama: juriData.nama, emel: juriData.emel }, kataLaluan);
    if (pgBaharu) penggunaDibuat++;
    if (ditukar) kataDitukar++;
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

  return { organisasi: organisasiDibuat, pengguna: penggunaDibuat, ahli: ahliDibuat, kataDitukar };
}

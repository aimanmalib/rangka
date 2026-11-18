import { fileURLToPath } from "node:url";
import type { Peranan } from "../peranan";
import type { Tetapan } from "../tetapan/skema";
import type { Db } from "./sambung";
import { migrasiDb, sambungDb } from "./sambung";
import * as skema from "./skema";

/**
 * Create an in-memory SQLite database with all migrations applied.
 *
 * Intended exclusively for vitest — do not use in production code.
 * Each call returns a fresh isolated database.
 */
export async function dbUjian(): Promise<Db> {
  const db = await sambungDb(":memory:");
  await migrasiDb(db, fileURLToPath(new URL("../../drizzle", import.meta.url)));
  return db;
}

// ---------------------------------------------------------------------------
// Fixtures and plain data shared by the tests of every app. Invented data only; tests only.
// ---------------------------------------------------------------------------

const ASAS = new Date(Date.UTC(2030, 0, 1));

/** Zones with no DST, DST with a 1-hour shift, and a 30-minute shift (Lord Howe). */
export const zonUjian = [
  "Asia/Kuala_Lumpur",
  "UTC",
  "America/New_York",
  "Europe/London",
  "Australia/Lord_Howe",
] as const;

/** Local dates (2030) on which a clock change happens in the zones above, so generators can draw them far more often than chance. */
export const hariUbahJamUjian = [
  "2030-03-10",
  "2030-03-31",
  "2030-04-07",
  "2030-10-06",
  "2030-10-27",
  "2030-11-03",
] as const;

export async function buatOrganisasi(db: Db, id: string, slug = `slug-${id}`): Promise<void> {
  await db.insert(skema.organisasi).values({ id, slug, nama: `Organisasi ${id}` });
}

/** A user row with no membership anywhere. Does nothing when the id already exists. */
export async function buatPengguna(db: Db, penggunaId: string): Promise<void> {
  const ada = await db.select({ id: skema.pengguna.id }).from(skema.pengguna);
  if (ada.some((p) => p.id === penggunaId)) return;
  await db.insert(skema.pengguna).values({
    id: penggunaId,
    name: `Pengguna ${penggunaId}`,
    email: `${penggunaId}@contoh.test`,
    emailVerified: false,
    createdAt: ASAS,
    updatedAt: ASAS,
  });
}

export async function buatPenggunaDanAhli(
  db: Db,
  organisasiId: string,
  penggunaId: string,
  peranan: Peranan,
): Promise<void> {
  await buatPengguna(db, penggunaId);
  await db.insert(skema.ahli).values({ organisasi_id: organisasiId, pengguna_id: penggunaId, peranan });
}

/** Write skeleton settings (zone, opening hours …) for an organisation. */
export async function tulisTetapanOrg(db: Db, organisasiId: string, data: Tetapan): Promise<void> {
  await db
    .insert(skema.tetapan)
    .values({ organisasi_id: organisasiId, data, dikemas_kini_pada: ASAS })
    .onConflictDoUpdate({ target: skema.tetapan.organisasi_id, set: { data, dikemas_kini_pada: ASAS } });
}

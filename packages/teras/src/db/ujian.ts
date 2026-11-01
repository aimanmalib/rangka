import { fileURLToPath } from "node:url";
import type { Db } from "./sambung";
import { migrasiDb, sambungDb } from "./sambung";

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

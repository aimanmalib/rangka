import { fileURLToPath } from "node:url";
import type { Db } from "@rangka/teras/pelayan";
import { dbUjian } from "@rangka/teras/ujian";
import { migrasiHadir } from "./sedia";

/** Folder of the Hadir migrations in this package. Tests only (uses `import.meta.url`). */
export const folderMigrasiHadirUjian = fileURLToPath(new URL("../../drizzle", import.meta.url));

/**
 * Fresh in-memory database with the teras migrations and the Hadir migrations applied.
 * Intended exclusively for vitest.
 */
export async function dbUjianHadir(): Promise<Db> {
  const db = await dbUjian();
  await migrasiHadir(db, folderMigrasiHadirUjian);
  return db;
}

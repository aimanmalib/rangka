import { fileURLToPath } from "node:url";
import type { Db } from "@rangka/teras/pelayan";
import { dbUjian } from "@rangka/teras/ujian";
import { migrasiTempah } from "./sedia";

/** Folder of the Tempah migrations in this package. Tests only (uses `import.meta.url`). */
export const folderMigrasiTempahUjian = fileURLToPath(new URL("../../drizzle", import.meta.url));

/**
 * Fresh in-memory database with the teras migrations and the Tempah migrations applied.
 * Intended exclusively for vitest.
 */
export async function dbUjianTempah(): Promise<Db> {
  const db = await dbUjian();
  await migrasiTempah(db, folderMigrasiTempahUjian);
  return db;
}

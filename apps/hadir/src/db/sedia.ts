import type { Db } from "@rangka/teras/pelayan";
import { migrasiDb } from "@rangka/teras/pelayan";
import { migrate } from "drizzle-orm/libsql/migrator";

/** Journal table of the Hadir migrations. Teras keeps its own, so neither journal sees the other's files. */
export const jadualJurnalHadir = "__drizzle_migrations_hadir";

export interface FolderMigrasi {
  /** Teras migrations (`packages/teras/drizzle`). */
  teras: string;
  /** Hadir migrations (`apps/hadir/drizzle`). */
  hadir: string;
}

/** Apply the Hadir migrations only. Assumes the teras tables already exist. */
export async function migrasiHadir(db: Db, folderHadir: string): Promise<void> {
  await migrate(db, { migrationsFolder: folderHadir, migrationsTable: jadualJurnalHadir });
}

/** Prepare a connected database: teras migrations first, then Hadir. Running it again changes nothing. */
export async function sediaDb(db: Db, folder: FolderMigrasi): Promise<void> {
  await migrasiDb(db, folder.teras);
  await migrasiHadir(db, folder.hadir);
}

import type { Db } from "@rangka/teras/pelayan";
import { migrasiDb } from "@rangka/teras/pelayan";
import { migrate } from "drizzle-orm/libsql/migrator";

/** Journal table of the Tempah migrations. Teras keeps its own, so neither journal sees the other's files. */
export const jadualJurnalTempah = "__drizzle_migrations_tempah";

// The busy timeout is set by teras `sambungDb` on every pooled connection, not here: a `PRAGMA busy_timeout` run
// through the client would reach one pooled connection only, and concurrent writers on the others would get SQLITE_BUSY at once.

export interface FolderMigrasi {
  /** Teras migrations (`packages/teras/drizzle`). */
  teras: string;
  /** Tempah migrations (`apps/tempah/drizzle`). */
  tempah: string;
}

/** Apply the Tempah migrations only. Assumes the teras tables already exist. */
export async function migrasiTempah(db: Db, folderTempah: string): Promise<void> {
  await migrate(db, { migrationsFolder: folderTempah, migrationsTable: jadualJurnalTempah });
}

/** Prepare a connected database: teras migrations first, then Tempah. Running it again changes nothing. */
export async function sediaDb(db: Db, folder: FolderMigrasi): Promise<void> {
  await migrasiDb(db, folder.teras);
  await migrasiTempah(db, folder.tempah);
}

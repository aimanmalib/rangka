import type { Db } from "@rangka/teras/pelayan";
import { migrasiDb } from "@rangka/teras/pelayan";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";

/** Journal table of the Tempah migrations. Teras keeps its own, so neither journal sees the other's files. */
export const jadualJurnalTempah = "__drizzle_migrations_tempah";

/** How long a writer waits for the SQLite write lock before SQLITE_BUSY (infrastructure, not business config). */
export const masaTungguSibukMs = 5000;

export interface FolderMigrasi {
  /** Teras migrations (`packages/teras/drizzle`). */
  teras: string;
  /** Tempah migrations (`apps/tempah/drizzle`). */
  tempah: string;
}

/** Apply the Tempah migrations only. Assumes the teras tables already exist. */
export async function migrasiTempah(db: Db, folderTempah: string): Promise<void> {
  await db.run(sql.raw(`PRAGMA busy_timeout = ${masaTungguSibukMs}`));
  await migrate(db, { migrationsFolder: folderTempah, migrationsTable: jadualJurnalTempah });
}

/** Prepare a connected database: teras migrations first, then Tempah. Running it again changes nothing. */
export async function sediaDb(db: Db, folder: FolderMigrasi): Promise<void> {
  await migrasiDb(db, folder.teras);
  await migrasiTempah(db, folder.tempah);
}

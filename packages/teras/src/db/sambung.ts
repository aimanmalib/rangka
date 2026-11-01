import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as skema from "./skema";

// Re-export schema so callers can use the Db type without importing skema separately.
export type { skema };

/**
 * Create and return a Drizzle instance connected to the given libsql URL.
 *
 * Accepts:
 *   - `file:<path>` — on-disk SQLite file
 *   - `:memory:`    — in-memory SQLite (useful for tests)
 *
 * Foreign-key enforcement is turned on immediately after connecting.
 */
export async function sambungDb(url: string) {
  const client = createClient({ url });

  // SQLite leaves foreign keys off per connection; turn them on before any query.
  await client.execute("PRAGMA foreign_keys = ON");

  return drizzle(client, { schema: skema });
}

export type Db = Awaited<ReturnType<typeof sambungDb>>;

/**
 * Run pending Drizzle migrations for a connected database.
 *
 * Migration SQL files are resolved relative to **this source file** so the
 * path works regardless of where the consumer calls from:
 *   `<this file's dir>/../../drizzle`
 *   → `packages/teras/drizzle`
 */
export async function migrasiDb(db: Db, folder: string): Promise<void> {
  // The caller passes the folder: bundlers (Next/Turbopack) rewrite import.meta.url, so it cannot be resolved here.
  await migrate(db, { migrationsFolder: folder });
}

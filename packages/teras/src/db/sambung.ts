import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { dalamGiliran, kunciFail } from "./kunciTulis";
import * as skema from "./skema";

// Re-export schema so callers can use the Db type without importing skema separately.
export type { skema };

/** Default busy timeout of `sambungDb` (infrastructure, not business config). */
export const masaTungguSibukMsLalai = 5000;

/**
 * Create and return a Drizzle instance connected to the given libsql URL.
 *
 * Accepts:
 *   - `file:<path>` — on-disk SQLite file
 *   - `:memory:`    — in-memory SQLite (useful for tests)
 *
 * Foreign-key enforcement is turned on immediately after connecting.
 *
 * `masaTungguSibukMs` is the SQLite busy timeout: how long a writer waits for another PROCESS's lock before
 * SQLITE_BUSY. It is passed to the client (libsql `timeout`) so it applies to EVERY connection of the client's pool.
 * A `PRAGMA busy_timeout` statement would reach only the one pooled connection that ran it.
 *
 * For a file database, `transaction()` of the returned instance is queued per file within this process (see
 * `kunciTulis.ts`), so two write transactions of one process never compete for the SQLite lock.
 */
export async function sambungDb(url: string, pilihan: { masaTungguSibukMs?: number } = {}) {
  const client = createClient({ url, timeout: pilihan.masaTungguSibukMs ?? masaTungguSibukMsLalai });

  // SQLite leaves foreign keys off per connection; turn them on before any query.
  await client.execute("PRAGMA foreign_keys = ON");

  const db = drizzle(client, { schema: skema });
  const kunci = kunciFail(url);
  if (kunci !== null) {
    const asal = db.transaction.bind(db);
    db.transaction = ((kerja, config) => dalamGiliran(kunci, () => asal(kerja, config))) as typeof db.transaction;
  }
  return db;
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

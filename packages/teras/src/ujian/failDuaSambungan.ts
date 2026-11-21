// A database FILE with two connections, for the concurrency tests of every package. Tests only.
// One call = one fresh temp folder, one file, the teras migrations (or the caller's own `sedia`) applied through the
// first connection, then two `sambungDb` connections to the file. Both are closed and the folder is removed afterwards,
// even when `kerja` throws.

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Db, migrasiDb, sambungDb } from "../db/sambung";

const folderTeras = fileURLToPath(new URL("../../drizzle", import.meta.url));

export interface PilihanDuaSambungan {
  /** Prepares the empty file through the first connection. Default: the teras migrations. An app passes teras + its own. */
  sedia?: (db: Db) => Promise<void>;
  /** Prefix of the temp folder name. */
  awalan?: string;
}

export async function denganDuaSambungan<T>(
  kerja: (db1: Db, db2: Db) => Promise<T>,
  pilihan: PilihanDuaSambungan = {},
): Promise<T> {
  const folder = await mkdtemp(join(tmpdir(), pilihan.awalan ?? "teras-serentak-"));
  const sambungan: Db[] = [];
  try {
    const url = `file:${join(folder, "ujian.db")}`;
    const db1 = await sambungDb(url);
    sambungan.push(db1);
    await (pilihan.sedia ?? ((d: Db) => migrasiDb(d, folderTeras)))(db1);
    const db2 = await sambungDb(url);
    sambungan.push(db2);
    return await kerja(db1, db2);
  } finally {
    for (const d of sambungan) d.$client.close();
    await rm(folder, { recursive: true, force: true });
  }
}

// A database FILE with two connections, for the concurrency property tests. Tests only.
// One call = one fresh temp folder, one file, teras + Hadir migrations applied, two `sambungDb` connections to the file.
// Both connections are closed and the folder is removed afterwards, even when `kerja` throws.

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Db, sambungDb } from "@rangka/teras/pelayan";
import { sediaDb } from "../db/sedia";
import { folderMigrasiHadirUjian } from "../db/ujian";

const folderTeras = fileURLToPath(new URL("../../../../packages/teras/drizzle", import.meta.url));

export async function denganDuaSambungan<T>(kerja: (db1: Db, db2: Db) => Promise<T>): Promise<T> {
  const folder = await mkdtemp(join(tmpdir(), "hadir-serentak-"));
  const sambungan: Db[] = [];
  try {
    const url = `file:${join(folder, "ujian.db")}`;
    const db1 = await sambungDb(url);
    sambungan.push(db1);
    await sediaDb(db1, { teras: folderTeras, hadir: folderMigrasiHadirUjian });
    const db2 = await sambungDb(url);
    sambungan.push(db2);
    return await kerja(db1, db2);
  } finally {
    for (const d of sambungan) d.$client.close();
    await rm(folder, { recursive: true, force: true });
  }
}

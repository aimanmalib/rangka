// A database FILE with two connections, for the concurrency property tests. Tests only.
// The temp folder, the two connections and the clean-up are the shared helper of teras; Hadir only says how the file
// is prepared (teras + Hadir migrations).

import { fileURLToPath } from "node:url";
import type { Db } from "@rangka/teras/pelayan";
import { denganDuaSambungan as denganDuaSambunganTeras } from "@rangka/teras/ujian/fail";
import { sediaDb } from "../db/sedia";
import { folderMigrasiHadirUjian } from "../db/ujian";

const folderTeras = fileURLToPath(new URL("../../../../packages/teras/drizzle", import.meta.url));

export function denganDuaSambungan<T>(kerja: (db1: Db, db2: Db) => Promise<T>): Promise<T> {
  return denganDuaSambunganTeras(kerja, {
    awalan: "hadir-serentak-",
    sedia: (db) => sediaDb(db, { teras: folderTeras, hadir: folderMigrasiHadirUjian }),
  });
}

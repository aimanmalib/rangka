// SERVER-ONLY — do not import from client components.
// Lazy singleton for the database connection shared with the other Rangka apps (one SQLite file).

import * as fs from "node:fs";
import * as path from "node:path";
import type { Db } from "@rangka/teras/pelayan";
import { sambungDb } from "@rangka/teras/pelayan";
import { type FolderMigrasi, sediaDb } from "@/db/sedia";

function akarRepo(): string {
  // `next dev` and `next build` run with cwd = apps/tempah; anything else is taken to be the repo root.
  const cwd = process.cwd();
  if (cwd.endsWith("apps/tempah") || cwd.endsWith("apps\\tempah")) return path.resolve(cwd, "../..");
  return cwd;
}

function folderMigrasi(): FolderMigrasi {
  const akar = akarRepo();
  return {
    teras: process.env.RANGKA_MIGRASI_DIR ?? path.join(akar, "packages", "teras", "drizzle"),
    tempah: process.env.RANGKA_MIGRASI_TEMPAH_DIR ?? path.join(akar, "apps", "tempah", "drizzle"),
  };
}

let dbSingleton: Promise<Db> | null = null;

async function bukaDb(): Promise<Db> {
  const url = process.env.RANGKA_DB_URL ?? `file:${path.join(akarRepo(), "state", "rangka.db")}`;
  if (url.startsWith("file:")) fs.mkdirSync(path.dirname(url.slice("file:".length)), { recursive: true });
  const db = await sambungDb(url);
  await sediaDb(db, folderMigrasi());
  return db;
}

export function dapatDb(): Promise<Db> {
  if (dbSingleton === null) {
    dbSingleton = bukaDb().catch((ralat: unknown) => {
      dbSingleton = null; // let the next request try again
      throw ralat;
    });
  }
  return dbSingleton;
}

// SERVER-ONLY helpers for an app's `lib/pelayan.ts`: where the repo root is, and how to open the database file.
// Exported through "@rangka/aplikasi/pelayan".

import * as fs from "node:fs";
import * as path from "node:path";
import type { Db } from "@rangka/teras/pelayan";
import { sambungDb } from "@rangka/teras/pelayan";

/**
 * Repo root. `next dev` and `next build` run with cwd = `apps/<namaApp>`; any other cwd is taken to be the repo root.
 */
export function akarRepoDari(namaApp: string): string {
  const cwd = process.cwd();
  const akhir = path.join("apps", namaApp);
  if (cwd.endsWith(akhir) || cwd.endsWith(`apps/${namaApp}`)) return path.resolve(cwd, "../..");
  return cwd;
}

/**
 * Connect to `url` and let `sedia` migrate it. A `file:` URL gets its folder created first.
 * `:memory:` and other URLs are passed to the driver as they are.
 */
export async function bukaDbFail(url: string, sedia: (db: Db) => Promise<void>): Promise<Db> {
  if (url.startsWith("file:")) fs.mkdirSync(path.dirname(url.slice("file:".length)), { recursive: true });
  const db = await sambungDb(url);
  await sedia(db);
  return db;
}

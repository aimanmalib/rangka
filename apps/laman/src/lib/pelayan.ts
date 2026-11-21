// apps/laman/src/lib/pelayan.ts
// SERVER-ONLY: jangan import daripada komponen pelanggan. / Do not import from client components.
// Bahagian khusus laman: laluan repo/migrasi dan bukaDb. Kod kongsi ada dalam @rangka/aplikasi/pelayan.
// The laman-specific part: repo/migration paths and bukaDb. Shared code lives in @rangka/aplikasi/pelayan.

import * as fs from "node:fs";
import * as path from "node:path";
import { daftarAwamDari } from "@rangka/aplikasi/demo";
import { ciptaPelayan } from "@rangka/aplikasi/pelayan";
import { migrasiDb, sambungDb } from "@rangka/teras/pelayan";

function akarRepo(): string {
  // Dalam laman, process.cwd() berakhir dengan "apps/laman" bila dijalankan dengan `next dev` atau `next build`.
  // In laman, process.cwd() ends with "apps/laman" when running via `next dev` or `next build`.
  const cwd = process.cwd();
  if (cwd.endsWith("apps/laman") || cwd.endsWith("apps\\laman")) {
    return path.resolve(cwd, "../..");
  }
  // Fallback: anggap kita di akar monorepo. / Fallback: assume we're at the monorepo root.
  return cwd;
}

function folderMigrasi(): string {
  return process.env.RANGKA_MIGRASI_DIR ?? path.join(akarRepo(), "packages", "teras", "drizzle");
}

async function bukaDb() {
  const dbUrl = process.env.RANGKA_DB_URL ?? `file:${path.join(akarRepo(), "state", "rangka.db")}`;

  // Pastikan folder state wujud bila guna fail. / Ensure the state directory exists for a file DB.
  if (dbUrl.startsWith("file:")) {
    fs.mkdirSync(path.dirname(dbUrl.slice("file:".length)), { recursive: true });
  }

  const db = await sambungDb(dbUrl);
  await migrasiDb(db, folderMigrasi());
  return db;
}

/** Laman has no demo and passes no konfig: the defaults apply, so public sign-up is off. */
export const daftarAwam = daftarAwamDari();

const pelayan = ciptaPelayan({
  namaKuki: "laman",
  bukaDb,
  urlAsasLalai: "http://localhost:3000",
  daftarAwam,
});

export const { dapatDb, dapatAuth, sesiSemasa, muatKonteksOrg } = pelayan;

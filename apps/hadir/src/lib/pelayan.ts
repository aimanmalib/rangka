// SERVER-ONLY — do not import from client components.
// Hadir-specific part: repo paths and bukaDb (teras + Hadir migrations). The shared code lives in @rangka/aplikasi/pelayan.

import * as path from "node:path";
import { daftarAwamDari, type HasilTetapanDemo, tetapanDemo } from "@rangka/aplikasi/demo";
import { akarRepoDari, bukaDbFail, ciptaPelayan } from "@rangka/aplikasi/pelayan";
import type { Db } from "@rangka/teras/pelayan";
import { type FolderMigrasi, sediaDb } from "@/db/sedia";
import { konfig, tetapanAuth } from "@/konfig";

const akarRepo = () => akarRepoDari("hadir");

function folderMigrasi(): FolderMigrasi {
  const akar = akarRepo();
  return {
    teras: process.env.RANGKA_MIGRASI_DIR ?? path.join(akar, "packages", "teras", "drizzle"),
    hadir: process.env.RANGKA_MIGRASI_HADIR_DIR ?? path.join(akar, "apps", "hadir", "drizzle"),
  };
}

function bukaDb(): Promise<Db> {
  const url = process.env.RANGKA_DB_URL ?? `file:${path.join(akarRepo(), "state", "rangka.db")}`;
  return bukaDbFail(url, (db) => sediaDb(db, folderMigrasi()));
}

/** Public sign-up switch from the demo settings (defaults file + `tetapan.tetapanDemo` of konfig.json). Off by default. */
export const daftarAwam = daftarAwamDari(konfig);

const pelayan = ciptaPelayan({
  namaKuki: "hadir",
  bukaDb,
  urlAsasLalai: tetapanAuth.urlAsasLalai,
  daftarAwam,
});

export const { dapatDb, dapatAuth, sesiSemasa, muatKonteksOrg, urlAsasAplikasi } = pelayan;

/** The Hadir part of the demo clone and sweep, handed to the shared start handler by `api/demo/mula/route.ts`. */
export { demoHadir as demoAplikasi } from "@/demo";

/** Demo settings of this app, read on every request: defaults, `tetapan.tetapanDemo` of konfig.json and the environment. */
export const tetapanDemoAplikasi = (): HasilTetapanDemo =>
  tetapanDemo({ konfig, env: process.env, log: (baris) => console.warn(baris) });

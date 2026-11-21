// SERVER-ONLY — do not import from client components.
// Hadir-specific part: repo paths and bukaDb (teras + Hadir migrations). The shared code lives in @rangka/aplikasi/pelayan.

import * as path from "node:path";
import { daftarAwamDari } from "@rangka/aplikasi/demo";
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

/** The Hadir part of the demo clone and sweep (demo task 14 hands it to the shared start handler; nothing calls it yet). */
export { demoHadir as demoAplikasi } from "@/demo";

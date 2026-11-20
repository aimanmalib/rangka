// SERVER-ONLY — do not import from client components.
// Tempah-specific part: repo paths and bukaDb (teras + Tempah migrations). The shared code lives in @rangka/aplikasi/pelayan.

import * as path from "node:path";
import { akarRepoDari, bukaDbFail, ciptaPelayan } from "@rangka/aplikasi/pelayan";
import type { Db } from "@rangka/teras/pelayan";
import { type FolderMigrasi, sediaDb } from "@/db/sedia";
import { tetapanAuth } from "@/konfig";

const akarRepo = () => akarRepoDari("tempah");

function folderMigrasi(): FolderMigrasi {
  const akar = akarRepo();
  return {
    teras: process.env.RANGKA_MIGRASI_DIR ?? path.join(akar, "packages", "teras", "drizzle"),
    tempah: process.env.RANGKA_MIGRASI_TEMPAH_DIR ?? path.join(akar, "apps", "tempah", "drizzle"),
  };
}

function bukaDb(): Promise<Db> {
  const url = process.env.RANGKA_DB_URL ?? `file:${path.join(akarRepo(), "state", "rangka.db")}`;
  return bukaDbFail(url, (db) => sediaDb(db, folderMigrasi()));
}

const pelayan = ciptaPelayan({
  namaKuki: "tempah",
  bukaDb,
  urlAsasLalai: tetapanAuth.urlAsasLalai,
});

export const { dapatDb, dapatAuth, sesiSemasa, muatKonteksOrg, urlAsasAplikasi } = pelayan;

/** The Tempah part of the demo clone and sweep (demo task 14 hands it to the shared start handler; nothing calls it yet). */
export { demoTempah as demoAplikasi } from "@/demo";

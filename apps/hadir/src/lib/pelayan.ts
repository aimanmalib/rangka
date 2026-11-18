// SERVER-ONLY — do not import from client components.
// Hadir-specific part: repo paths and bukaDb (teras + Hadir migrations). The shared code lives in @rangka/aplikasi/pelayan.

import * as path from "node:path";
import { akarRepoDari, bukaDbFail, ciptaPelayan } from "@rangka/aplikasi/pelayan";
import type { Db } from "@rangka/teras/pelayan";
import { type FolderMigrasi, sediaDb } from "@/db/sedia";
import { tetapanAuth } from "@/konfig";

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

const pelayan = ciptaPelayan({
  namaKuki: "hadir",
  bukaDb,
  urlAsasLalai: tetapanAuth.urlAsasLalai,
});

export const { dapatDb, dapatAuth, sesiSemasa, muatKonteksOrg } = pelayan;

/** The public origin of this app: the same one the auth library uses (`BETTER_AUTH_URL`, set by deploy). Used for the QR target. */
export function urlAsasAplikasi(): string {
  return process.env.BETTER_AUTH_URL ?? tetapanAuth.urlAsasLalai;
}

// `pnpm demo:set-semula` (demo R7): delete every demo tenant of every app, run the idempotent seeds, make sure each
// template row exists, and exit 0. Run it from the repo root with `tsx`. It prints counts only: never a slug, kod or address.
//
// Environment (the same names the apps use): RANGKA_DB_URL (default `file:<repo>/state/rangka.db`; a `file:` database
// must already exist), RANGKA_MIGRASI_DIR, RANGKA_MIGRASI_TEMPAH_DIR, RANGKA_MIGRASI_HADIR_DIR (default: the folders in
// this repo). A missing database file or migrations folder is one plain line on stderr and exit code 1.
//
// Imports are relative on purpose: the repo root has no dependency on the workspace packages.

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { migrasiHadir } from "../apps/hadir/src/db/sedia";
import { demoHadir } from "../apps/hadir/src/demo";
import { semaiHadirDemo, templatHadir } from "../apps/hadir/src/demo/semai";
import { migrasiTempah } from "../apps/tempah/src/db/sedia";
import { demoTempah } from "../apps/tempah/src/demo";
import { semaiTempahDemo, templatRumahHantu, templatTempah } from "../apps/tempah/src/demo/semai";
import { migrasiDb, sambungDb } from "../packages/teras/src/db/sambung";
import { semaiTerasPenuh } from "../packages/teras/src/demo/semaiTeras";
import { setSemulaDemo } from "../packages/teras/src/demo/setSemula";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");

function gagal(mesej: string): never {
  console.error(`Ralat: ${mesej}`);
  process.exit(1);
}

async function utama(): Promise<void> {
  const url = process.env.RANGKA_DB_URL ?? `file:${join(akar, "state", "rangka.db")}`;
  if (url.startsWith("file:") && !existsSync(url.slice("file:".length))) gagal("the database file does not exist");

  const folder = {
    teras: process.env.RANGKA_MIGRASI_DIR ?? join(akar, "packages", "teras", "drizzle"),
    tempah: process.env.RANGKA_MIGRASI_TEMPAH_DIR ?? join(akar, "apps", "tempah", "drizzle"),
    hadir: process.env.RANGKA_MIGRASI_HADIR_DIR ?? join(akar, "apps", "hadir", "drizzle"),
  };
  for (const f of Object.values(folder)) {
    if (!existsSync(f)) gagal("a migrations folder does not exist");
  }

  const db = await sambungDb(url);
  await migrasiDb(db, folder.teras);
  await migrasiTempah(db, folder.tempah);
  await migrasiHadir(db, folder.hadir);

  const hasil = await setSemulaDemo(db, {
    bahagian: [demoTempah, demoHadir],
    sekarang: Date.now(),
    semai: async (d, saatSemai, sekarang) => {
      await semaiTerasPenuh(d);
      // Template file at its frozen instant; the haunted house is re-anchored at the reset instant.
      await semaiTempahDemo(d, saatSemai(templatTempah().aplikasi), sekarang);
      // Hadir seeds at the reset instant; a template sesi that the lazy close shut is reopened against the template instant (J9).
      await semaiHadirDemo(d, saatSemai(templatHadir().aplikasi), sekarang);
    },
    templat: [templatTempah(), templatRumahHantu(), templatHadir()],
  });
  console.log(`tenan dipadam: ${hasil.bil}`);
  if (hasil.tertinggal > 0) console.log(`tenan tertinggal: ${hasil.tertinggal}`);
}

utama().then(
  () => process.exit(0),
  (ralat: unknown) => gagal(ralat instanceof Error ? ralat.message : "unexpected error"),
);

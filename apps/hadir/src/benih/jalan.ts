// CLI: `pnpm --filter @rangka/hadir seed`. Seeds the fictional Hadir demo data after the teras seed.
// Same database rules as the teras seed: `RANGKA_DB_URL`, or `file:<repo>/state/rangka.db`. Prints counts, never a kod.

import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sambungDb } from "@rangka/teras/pelayan";
import { sediaDb } from "../db/sedia";
import { semaiHadir, skemaBenihHadir } from "./benih";

async function utama(): Promise<void> {
  const akar = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
  const folderState = join(akar, "state");
  mkdirSync(folderState, { recursive: true });
  const url = process.env.RANGKA_DB_URL ?? `file:${join(folderState, "rangka.db")}`;

  let mentah: unknown;
  try {
    mentah = JSON.parse(readFileSync(join(akar, "apps", "hadir", "benih.json"), "utf-8"));
  } catch (ralat) {
    console.error(`Ralat: tidak dapat membaca benih.json: ${(ralat as Error).message}`);
    process.exit(1);
  }
  const data = skemaBenihHadir.safeParse(mentah);
  if (!data.success) {
    console.error(`Ralat: benih.json tidak sah: ${data.error.issues[0]?.message}`);
    process.exit(1);
  }

  try {
    const db = await sambungDb(url);
    await sediaDb(db, {
      teras: process.env.RANGKA_MIGRASI_DIR ?? join(akar, "packages", "teras", "drizzle"),
      hadir: process.env.RANGKA_MIGRASI_HADIR_DIR ?? join(akar, "apps", "hadir", "drizzle"),
    });
    const hasil = await semaiHadir(db, data.data, Date.now());
    console.log(`Benih Hadir ditanam: ${hasil.sesi} sesi, ${hasil.kehadiran} kehadiran.`);
    process.exit(0);
  } catch (ralat) {
    console.error(`Ralat: ${(ralat as Error).message}`);
    process.exit(1);
  }
}

void utama();

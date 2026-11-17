// CLI: `pnpm --filter @rangka/tempah seed`. Seeds the fictional Tempah demo data after the teras seed.
// Same database rules as the teras seed: `RANGKA_DB_URL`, or `file:<repo>/state/rangka.db`.

import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sambungDb } from "@rangka/teras/pelayan";
import { sediaDb } from "../db/sedia";
import { semaiTempah, skemaBenihTempah } from "./benih";

async function utama(): Promise<void> {
  const akar = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
  const folderState = join(akar, "state");
  mkdirSync(folderState, { recursive: true });
  const url = process.env.RANGKA_DB_URL ?? `file:${join(folderState, "rangka.db")}`;

  let mentah: unknown;
  try {
    mentah = JSON.parse(readFileSync(join(akar, "apps", "tempah", "benih.json"), "utf-8"));
  } catch (ralat) {
    console.error(`Ralat: tidak dapat membaca benih.json: ${(ralat as Error).message}`);
    process.exit(1);
  }
  const data = skemaBenihTempah.safeParse(mentah);
  if (!data.success) {
    console.error(`Ralat: benih.json tidak sah: ${data.error.issues[0]?.message}`);
    process.exit(1);
  }

  try {
    const db = await sambungDb(url);
    await sediaDb(db, {
      teras: process.env.RANGKA_MIGRASI_DIR ?? join(akar, "packages", "teras", "drizzle"),
      tempah: process.env.RANGKA_MIGRASI_TEMPAH_DIR ?? join(akar, "apps", "tempah", "drizzle"),
    });
    const hasil = await semaiTempah(db, data.data, new Date());
    console.log(`Benih Tempah ditanam: ${hasil.sumber} sumber, ${hasil.tempahan} tempahan.`);
    process.exit(0);
  } catch (ralat) {
    console.error(`Ralat: ${(ralat as Error).message}`);
    process.exit(1);
  }
}

void utama();

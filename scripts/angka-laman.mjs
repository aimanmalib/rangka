/**
 * angka-laman.mjs — the repo numbers shown on the laman home page (J2-1).
 * Node >= 22, ESM, no dependencies.
 *
 *   node scripts/angka-laman.mjs   writes apps/laman/src/lib/angka.json
 *
 * The numbers come from scripts/angka.mjs (counted from the working tree); this file only picks the ones the page uses.
 */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { kumpulAngka } from "./angka.mjs";
import { adalahUtama, akarRepo, siri } from "./xray-bersama.mjs";

/** Where the picked numbers are written, relative to the repo root. */
export const LALUAN_ANGKA_LAMAN = "apps/laman/src/lib/angka.json";

/**
 * The numbers of the home page, from the object `kumpulAngka` returns.
 * `spec` is the number of distinct spec names.
 */
export function pilihAngka(angka) {
  return {
    ejen: angka.kiro.ejen,
    hooks: angka.kiro.hooks,
    kredit: angka.kiro.kredit.jumlah,
    mcpAlat: angka.kiro.mcpAlat,
    sesiLog: angka.kiro.sesiLog,
    spec: new Set(Object.keys(angka.spec)).size,
    steering: angka.kiro.steering,
  };
}

function utama() {
  try {
    const akar = akarRepo();
    writeFileSync(join(akar, LALUAN_ANGKA_LAMAN), siri(pilihAngka(kumpulAngka(akar))));
    console.log(`angka-laman: wrote ${LALUAN_ANGKA_LAMAN}`);
    return 0;
  } catch (ralat) {
    console.error(`angka-laman: ${ralat instanceof Error ? ralat.message : String(ralat)}`);
    return 1;
  }
}

if (adalahUtama(import.meta.url)) process.exitCode = utama();

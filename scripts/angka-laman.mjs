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
import { kumpulBahagian } from "./bahagian-kiro.mjs";
import { adalahUtama, akarRepo, siri } from "./xray-bersama.mjs";

/** Where the picked numbers are written, relative to the repo root. */
export const LALUAN_ANGKA_LAMAN = "apps/laman/src/lib/angka.json";

/**
 * The numbers of the home page, from the object `kumpulAngka` returns and the one `kumpulBahagian` returns.
 * `hookEjen` is the number of hook entries of the agent file `rangka.json` (the hooks the build ran),
 * `logHook` the session logs that quote a hook (`hook.logPostToolUse` of bahagian-kiro.mjs),
 * `spec` the number of distinct spec names. The IDE hook files (`kiro.hooks`) are not shown.
 */
export function pilihAngka(angka, bahagian) {
  return {
    ejen: angka.kiro.ejen,
    hookEjen: angka.kiro.hookEjen,
    kredit: angka.kiro.kredit.jumlah,
    logHook: bahagian.hook.logPostToolUse,
    mcpAlat: angka.kiro.mcpAlat,
    sesiLog: angka.kiro.sesiLog,
    spec: new Set(Object.keys(angka.spec)).size,
    steering: angka.kiro.steering,
  };
}

function utama() {
  try {
    const akar = akarRepo();
    writeFileSync(join(akar, LALUAN_ANGKA_LAMAN), siri(pilihAngka(kumpulAngka(akar), kumpulBahagian(akar))));
    console.log(`angka-laman: wrote ${LALUAN_ANGKA_LAMAN}`);
    return 0;
  } catch (ralat) {
    console.error(`angka-laman: ${ralat instanceof Error ? ralat.message : String(ralat)}`);
    return 1;
  }
}

if (adalahUtama(import.meta.url)) process.exitCode = utama();

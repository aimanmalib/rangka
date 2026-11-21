/**
 * xray-bersama.mjs — helpers shared by asal-usul.mjs and peratus-rangka.mjs (R10).
 * Node >= 22, ESM, no dependencies.
 *
 * Exports:
 *   akarRepo()        repo root, found from this file's own location (not from the cwd)
 *   siri(nilai)       deterministic JSON text: keys sorted, 2 spaces, final newline
 *   jalankanAlat(...) write the generated file, or compare with it when `semak` is true
 *   adalahUtama(url)  true when the module is the entry point of the process
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Repo root: the folder above `scripts/`. */
export function akarRepo() {
  return resolve(dirname(fileURLToPath(import.meta.url)), "..");
}

/** Copy with object keys sorted at every depth; arrays keep their order. */
function isihKunci(nilai) {
  if (Array.isArray(nilai)) return nilai.map(isihKunci);
  if (nilai !== null && typeof nilai === "object") {
    return Object.fromEntries(
      Object.keys(nilai)
        .sort()
        .map((kunci) => [kunci, isihKunci(nilai[kunci])]),
    );
  }
  return nilai;
}

/** Same input, same bytes: sorted keys, 2-space indent, final newline, no timestamps. */
export function siri(nilai) {
  return `${JSON.stringify(isihKunci(nilai), null, 2)}\n`;
}

/** True when `urlModul` (import.meta.url) is the script that node was started with. */
export function adalahUtama(urlModul) {
  return Boolean(process.argv[1]) && urlModul === pathToFileURL(resolve(process.argv[1])).href;
}

/**
 * Generate or check one output file.
 * @param {{ nama: string, akar: string, laluanKeluar: string, jana: (akar: string) => string, semak: boolean }} pilihan
 * @returns {number} exit code (0 ok, 1 failure); prints one line to stdout or stderr
 */
export function jalankanAlat({ nama, akar, laluanKeluar, jana, semak }) {
  let teks;
  try {
    teks = jana(akar);
  } catch (ralat) {
    console.error(`${nama}: ${ralat instanceof Error ? ralat.message : String(ralat)}`);
    return 1;
  }
  const fail = join(akar, laluanKeluar);
  if (semak) {
    const sedia = existsSync(fail) ? readFileSync(fail, "utf8") : null;
    if (sedia !== teks) {
      console.error(`${nama}: ${laluanKeluar} is out of date, run pnpm xray:jana`);
      return 1;
    }
    console.log(`${nama}: OK`);
    return 0;
  }
  mkdirSync(dirname(fail), { recursive: true });
  writeFileSync(fail, teks);
  console.log(`${nama}: wrote ${laluanKeluar}`);
  return 0;
}

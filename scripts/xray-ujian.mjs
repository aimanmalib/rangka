/**
 * xray-ujian.mjs — small helpers for the X-ray script tests (not a test file itself).
 * Builds a throw-away file tree in the OS temp folder, so tests never depend on the repo path, git or state/.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** A new empty temp folder. */
export function folderSementara(awalan) {
  return mkdtempSync(join(tmpdir(), `${awalan}-`));
}

/** Write { "relative/path": "text" } under `akar`, creating folders. */
export function tulisPokok(akar, fail) {
  for (const [laluan, teks] of Object.entries(fail)) {
    const penuh = join(akar, laluan);
    mkdirSync(dirname(penuh), { recursive: true });
    writeFileSync(penuh, teks);
  }
}

export function padamFolder(folder) {
  rmSync(folder, { recursive: true, force: true });
}

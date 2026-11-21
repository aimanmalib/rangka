/**
 * bina-alat.test.mjs — test of the bundle builder (P12-1).
 * Builds into a temp dir, checks the bundle and the copied native package.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");
const MASA_HAD = 120_000;

let keluar;

afterAll(() => {
  if (keluar) rmSync(keluar, { recursive: true, force: true });
});

describe("bina-alat", () => {
  it(
    "bundles the reset script and copies the native libsql package",
    () => {
      keluar = mkdtempSync(join(tmpdir(), "bina-alat-"));
      const hasil = spawnSync(process.execPath, [join(akar, "scripts", "bina-alat.mjs"), keluar], {
        cwd: akar,
        encoding: "utf8",
        timeout: MASA_HAD,
      });
      expect(hasil.stderr).toBe("");
      expect(hasil.status).toBe(0);

      const bundle = join(keluar, "demo-set-semula.mjs");
      expect(existsSync(bundle)).toBe(true);

      const folderLibsql = join(keluar, "node_modules", "@libsql");
      const natif = readdirSync(folderLibsql);
      expect(natif.length).toBe(1);
      expect(existsSync(join(folderLibsql, natif[0], "package.json"))).toBe(true);

      const teks = readFileSync(bundle, "utf8");
      expect(teks).not.toContain('new URL("../../benih.json"');
    },
    MASA_HAD,
  );
});

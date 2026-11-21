/**
 * bina-alat.mjs — bundle the demo reset script into one ESM file for the production image.
 * Bungkus skrip tetap semula demo menjadi satu fail ESM untuk imej produksi.
 *
 * Usage: node scripts/bina-alat.mjs <out-dir>
 * Run in the image: node /app/alat/demo-set-semula.mjs
 */

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

// Tunables / Tetapan
const FAIL_MASUK = "scripts/demo-set-semula.ts"; // entry file, relative to the repo root
const NAMA_KELUAR = "demo-set-semula.mjs"; // bundle file name
const SASARAN_NODE = "node22";
const PAKEJ_PENDUDUK = "packages/teras/package.json"; // where `@libsql/client` is resolved from
const BANNER =
  'import { createRequire as cipta_require_esm } from "node:module"; const require = cipta_require_esm(import.meta.url);';

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");

function gagal(mesej) {
  process.stderr.write(`${mesej}\n`);
  process.exit(1);
}

function gagal0(m) {
  const lokasi = m.location ? ` (${m.location.file}:${m.location.line})` : "";
  process.stderr.write(`${m.text}${lokasi}\n`);
}

/**
 * Folder of package `nama`: resolve its main entry, then walk up to the package.json named `nama`.
 * Needed because many packages do not export "./package.json".
 */
function folderPakej(req, nama) {
  let folder = dirname(req.resolve(nama));
  for (;;) {
    const fail = join(folder, "package.json");
    if (existsSync(fail)) {
      try {
        if (JSON.parse(readFileSync(fail, "utf8")).name === nama) return folder;
      } catch {
        // unreadable package.json: keep walking up
      }
    }
    const induk = dirname(folder);
    if (induk === folder) gagal(`bina-alat: package folder of ${nama} not found`);
    folder = induk;
  }
}

/** Native target name of @libsql; only Linux glibc is supported (image: node:22-bookworm-slim). */
function sasaranNatif() {
  if (process.platform !== "linux") gagal(`bina-alat: unsupported platform ${process.platform}`);
  const glibc = process.report?.getReport?.().header?.glibcVersionRuntime;
  if (!glibc) gagal("bina-alat: glibc not detected (musl is not supported)");
  return `${process.platform}-${process.arch}-gnu`;
}

const folderKeluar = process.argv[2];
if (!folderKeluar) gagal("usage: node scripts/bina-alat.mjs <out-dir>");
const keluar = resolve(folderKeluar);
const sasaran = sasaranNatif();

// 1. Bundle. Any warning (for example `import.meta` in a CJS-like path) fails the build.
mkdirSync(keluar, { recursive: true });
const failBundle = join(keluar, NAMA_KELUAR);
let hasil;
try {
  hasil = await build({
    entryPoints: [join(akar, FAIL_MASUK)],
    outfile: failBundle,
    bundle: true,
    platform: "node",
    format: "esm",
    target: SASARAN_NODE,
    banner: { js: BANNER },
    logLevel: "silent",
  });
} catch (ralat) {
  const mesej = [...(ralat.errors ?? []), ...(ralat.warnings ?? [])];
  if (mesej.length === 0) gagal(`bina-alat: ${ralat.message}`);
  for (const m of mesej) gagal0(m);
  process.exit(1);
}

if (hasil.errors.length > 0 || hasil.warnings.length > 0) {
  for (const m of [...hasil.errors, ...hasil.warnings]) gagal0(m);
  rmSync(failBundle, { force: true });
  process.exit(1);
}

// 2. Native libsql package next to the bundle, so `require("@libsql/<target>")` resolves.
const dariTeras = createRequire(join(akar, PAKEJ_PENDUDUK));
const folderKlien = folderPakej(dariTeras, "@libsql/client");
const dariKlien = createRequire(join(folderKlien, "package.json"));
const folderLibsql = folderPakej(dariKlien, "libsql");
const dariLibsql = createRequire(join(folderLibsql, "package.json"));
const folderNatif = folderPakej(dariLibsql, `@libsql/${sasaran}`);
const tujuan = join(keluar, "node_modules", "@libsql", sasaran);
rmSync(tujuan, { recursive: true, force: true });
mkdirSync(dirname(tujuan), { recursive: true });
cpSync(folderNatif, tujuan, { recursive: true, dereference: true });

const kb = Math.round(statSync(failBundle).size / 1024);
process.stdout.write(`${failBundle} ${kb} KB, native ${sasaran}\n`);

// fail.mjs: bahagian fail sistem penjana. / File-system side of the generator.

import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** Folder pakej penjana dan akar repo. / The penjana package folder and the repo root. */
export const folderPenjana = fileURLToPath(new URL("..", import.meta.url));
export const akarRepo = resolve(folderPenjana, "..", "..");

/**
 * @typedef {{ namaTerpelihara: string[], portMula: number, corakNama: string, templat: string, akhiranTemplat: string }} KonfigPenjana
 */

/** @returns {Promise<KonfigPenjana>} */
export async function bacaKonfig() {
  return JSON.parse(await readFile(join(folderPenjana, "konfig.json"), "utf8"));
}

/**
 * Ralat: fail dalam folder templat tanpa akhiran. `fail` ialah laluan relatif fail itu.
 * Error: a file in the template folder lacks the suffix. `fail` is its relative path.
 */
export class RalatAkhiranTemplat extends Error {
  /**
   * @param {string} fail
   * @param {string} akhiran
   */
  constructor(fail, akhiran) {
    super(`Template file without the "${akhiran}" suffix: ${fail}`);
    this.name = "RalatAkhiranTemplat";
    this.fail = fail;
    this.akhiran = akhiran;
  }
}

/**
 * Baca folder templat secara rekursif. Hanya fail berakhiran `akhiran` diambil dan akhiran
 * dibuang daripada laluan (`page.tsx.templat` jadi `page.tsx`). Fail tanpa akhiran = RalatAkhiranTemplat.
 * Laluan guna "/" dan disusun.
 * Read the template folder recursively. Only files ending with `akhiran` are taken and the suffix is
 * dropped from the path. A file without the suffix throws RalatAkhiranTemplat. Paths use "/" and are sorted.
 *
 * @param {string} akar
 * @param {string} akhiran
 * @returns {Promise<{ laluan: string, kandungan: string }[]>}
 */
export async function bacaTemplat(akar, akhiran) {
  /** @type {{ laluan: string, kandungan: string }[]} */
  const hasil = [];
  /** @param {string} folder */
  async function jelajah(folder) {
    for (const entri of await readdir(folder, { withFileTypes: true })) {
      const penuh = join(folder, entri.name);
      if (entri.isDirectory()) {
        await jelajah(penuh);
      } else if (entri.isFile()) {
        const laluan = relative(akar, penuh).split(sep).join("/");
        if (!laluan.endsWith(akhiran) || laluan.length === akhiran.length) {
          throw new RalatAkhiranTemplat(laluan, akhiran);
        }
        hasil.push({ laluan: laluan.slice(0, -akhiran.length), kandungan: await readFile(penuh, "utf8") });
      }
    }
  }
  await jelajah(akar);
  return hasil.sort((a, b) => (a.laluan < b.laluan ? -1 : 1));
}

/**
 * Nama folder dalam apps/. Folder tiada = senarai kosong.
 * Folder names inside apps/. A missing folder gives an empty list.
 *
 * @param {string} folderApps
 * @returns {Promise<string[]>}
 */
export async function senaraiApp(folderApps) {
  try {
    const entri = await readdir(folderApps, { withFileTypes: true });
    return entri.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch (ralat) {
    if (/** @type {NodeJS.ErrnoException} */ (ralat).code === "ENOENT") return [];
    throw ralat;
  }
}

/**
 * Port dev setiap aplikasi: "-p <port>" dalam scripts.dev bagi apps/<nama>/package.json.
 * Dev port of each app: "-p <port>" in scripts.dev of apps/<name>/package.json.
 *
 * @param {string} folderApps
 * @returns {Promise<number[]>}
 */
export async function bacaPortSedia(folderApps) {
  /** @type {number[]} */
  const port = [];
  for (const nama of await senaraiApp(folderApps)) {
    try {
      const pkg = JSON.parse(await readFile(join(folderApps, nama, "package.json"), "utf8"));
      const padan = /(?:^|\s)-p\s+(\d+)/.exec(String(pkg?.scripts?.dev ?? ""));
      if (padan?.[1] !== undefined) port.push(Number(padan[1]));
    } catch {
      // Folder tanpa package.json yang boleh dibaca tidak menduduki port. / No readable package.json: no port in use.
    }
  }
  return port;
}

/**
 * Tulis pelan di bawah folderApp. Enggan jika folder sudah wujud; tidak menulis di luar folderApp.
 * Write the plan under folderApp. Refuses when the folder exists; never writes outside folderApp.
 *
 * @param {string} folderApp
 * @param {{ laluan: string, kandungan: string }[]} pelan
 * @returns {Promise<number>} bilangan fail / file count
 */
export async function tulisPelan(folderApp, pelan) {
  const akar = resolve(folderApp);
  for (const { laluan } of pelan) {
    const sasaran = resolve(akar, laluan);
    if (!sasaran.startsWith(akar + sep)) throw new Error(`Path escapes the app folder: ${laluan}`);
  }
  await mkdir(dirname(akar), { recursive: true });
  // Tanpa recursive: gagal dengan EEXIST jika folder sudah ada. / Not recursive: fails with EEXIST if the folder exists.
  await mkdir(akar);
  for (const { laluan, kandungan } of pelan) {
    const sasaran = resolve(akar, laluan);
    await mkdir(dirname(sasaran), { recursive: true });
    await writeFile(sasaran, kandungan, "utf8");
  }
  return pelan.length;
}

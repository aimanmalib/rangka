/**
 * peratus-rangka.mjs — how much of the code an app loads comes from the skeleton (R10, X-ray).
 * Node >= 22, ESM, no dependencies.
 *
 * For each app: start from every non-test .ts/.tsx/.css file under apps/<app>/src, follow the static imports,
 * count the non-blank lines of every reached file. Skeleton = reached files under packages/, app = under apps/<app>/.
 * Writes packages/aplikasi/src/xray/peratus.json (deterministic).
 *
 *   node scripts/peratus-rangka.mjs           write the file
 *   node scripts/peratus-rangka.mjs --semak   compare with the committed file, exit 1 "run pnpm xray:jana" when different
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { adalahUtama, akarRepo, jalankanAlat, siri } from "./xray-bersama.mjs";

export const LALUAN_KELUAR = "packages/aplikasi/src/xray/peratus.json";
export const APLIKASI = ["tempah", "hadir"];

/** Extensions that are counted. Other files that an import reaches (json, images) are not code and are skipped. */
const EXT_KIRA = new Set([".ts", ".tsx", ".css", ".mjs", ".js"]);
/** Extensions whose imports are followed (css is a leaf). */
const EXT_IKUT = new Set([".ts", ".tsx", ".mjs", ".js"]);
/** Tried in this order after an import path without extension, and for `/index`. */
const EXT_CUBA = [".ts", ".tsx", ".mjs", ".js"];
/** Root files: only these are starting points. */
const EXT_AKAR = new Set([".ts", ".tsx", ".css"]);

/** Path with "/" separators, relative to the repo root. */
function rel(akar, mutlak) {
  return relative(akar, mutlak).split(sep).join("/");
}

function adalahFail(laluan) {
  try {
    return statSync(laluan).isFile();
  } catch {
    return false;
  }
}

/** A test file: `*.test.*` (also `.property.test.`), or anything under a folder named ujian or __tests__. */
export function adalahUjian(laluanRelatif) {
  const bahagian = laluanRelatif.split(/[\\/]/);
  const nama = bahagian[bahagian.length - 1] ?? "";
  if (/\.test\./.test(nama)) return true;
  return bahagian.slice(0, -1).some((b) => b === "ujian" || b === "__tests__");
}

/** Non-blank lines. */
export function kiraBaris(teks) {
  return teks.split(/\r?\n/).filter((b) => b.trim() !== "").length;
}

/** round(100 × skeleton / (skeleton + app)); 0 when both are empty. */
export function kiraPeratus(barisRangka, barisAplikasi) {
  const jumlah = barisRangka + barisAplikasi;
  return jumlah === 0 ? 0 : Math.round((100 * barisRangka) / jumlah);
}

/**
 * Static import specifiers of a source text: `import … from "x"`, `export … from "x"`, `import "x"`, `import("x")`.
 * Lines that start with `//`, `*` or `/*` are dropped first, so a comment that shows an import is not followed.
 */
export function cabutSpesifier(teks) {
  const kod = teks
    .split(/\r?\n/)
    .filter((baris) => !/^\s*(?:\/\/|\*|\/\*)/.test(baris))
    .join("\n");
  const hasil = new Set();
  const pola = [
    /^[ \t]*(?:import|export)\b[^"'`;=(]*?\bfrom\s*["']([^"']+)["']/gm,
    /^[ \t]*import\s*["']([^"']+)["']/gm,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const p of pola) for (const padan of kod.matchAll(p)) hasil.add(padan[1]);
  return [...hasil];
}

/** Resolve a path without or with extension to an existing file, or null. */
function cariFail(asas) {
  if (adalahFail(asas)) return asas;
  for (const ext of EXT_CUBA) if (adalahFail(asas + ext)) return asas + ext;
  // TypeScript style: "./x.js" written for x.ts
  if (/\.m?js$/.test(asas)) {
    const tanpa = asas.replace(/\.m?js$/, "");
    for (const ext of [".ts", ".tsx"]) if (adalahFail(tanpa + ext)) return tanpa + ext;
  }
  for (const ext of EXT_CUBA) if (adalahFail(join(asas, `index${ext}`))) return join(asas, `index${ext}`);
  return null;
}

/** Target of an "exports" entry: a string, or the import/default condition of an object. */
function sasaranExports(nilai) {
  if (typeof nilai === "string") return nilai;
  if (nilai && typeof nilai === "object") {
    for (const syarat of ["import", "default"]) if (typeof nilai[syarat] === "string") return nilai[syarat];
  }
  return null;
}

/**
 * Absolute path an import specifier points to, or null when it is not ours to follow (npm package, node:, json).
 * Throws when a relative, "@/" or "@rangka/" specifier cannot be resolved.
 */
export function selesaikan({ akar, app, dari, spesifier, cachePkg }) {
  const gagal = (sebab) => new Error(`${rel(akar, dari)}: cannot resolve import "${spesifier}" (${sebab})`);
  if (spesifier.endsWith(".json")) return null;
  let asas;
  if (spesifier.startsWith(".")) {
    asas = resolve(dirname(dari), spesifier);
  } else if (spesifier.startsWith("@/")) {
    const folderApp = join(akar, "apps", app);
    if (!rel(akar, dari).startsWith(`apps/${app}/`)) throw gagal(`"@/" is only valid inside apps/${app}`);
    asas = join(folderApp, "src", spesifier.slice(2));
  } else if (spesifier.startsWith("@rangka/")) {
    const padan = /^@rangka\/([^/]+)(\/.+)?$/.exec(spesifier);
    if (!padan) throw gagal("bad package name");
    const folderPkg = join(akar, "packages", padan[1]);
    const failPkg = join(folderPkg, "package.json");
    if (!adalahFail(failPkg)) throw gagal(`no packages/${padan[1]}/package.json`);
    if (!cachePkg.has(failPkg)) cachePkg.set(failPkg, JSON.parse(readFileSync(failPkg, "utf8")));
    const kunci = padan[2] ? `.${padan[2]}` : ".";
    const sasaran = sasaranExports(cachePkg.get(failPkg).exports?.[kunci]);
    if (sasaran === null) throw gagal(`packages/${padan[1]} has no exports entry "${kunci}"`);
    const mutlak = resolve(folderPkg, sasaran);
    if (!adalahFail(mutlak)) throw gagal(`exports entry "${kunci}" points to a missing file`);
    return mutlak;
  } else {
    return null;
  }
  // Check the allowed roots first, so a path that leaves them says so instead of "no such file".
  const relAsas = rel(akar, asas);
  if (!relAsas.startsWith("packages/") && !relAsas.startsWith(`apps/${app}/`)) {
    throw gagal(`outside packages/ and apps/${app}/`);
  }
  const jumpa = cariFail(asas);
  if (jumpa === null) throw gagal("no such file");
  return EXT_KIRA.has(extname(jumpa)) ? jumpa : null;
}

/** Non-test .ts/.tsx/.css files under apps/<app>/src, sorted. */
export function failAkar(akar, app) {
  const hasil = [];
  const jalan = (folder) => {
    for (const masuk of readdirSync(folder, { withFileTypes: true })) {
      if (masuk.name === "node_modules" || masuk.name === ".next") continue;
      const penuh = join(folder, masuk.name);
      if (masuk.isDirectory()) jalan(penuh);
      else if (EXT_AKAR.has(extname(masuk.name)) && !adalahUjian(rel(akar, penuh))) hasil.push(penuh);
    }
  };
  const folderSrc = join(akar, "apps", app, "src");
  if (!existsSync(folderSrc)) throw new Error(`apps/${app}/src does not exist`);
  jalan(folderSrc);
  return hasil.sort();
}

/** Walk the imports of one app. Returns { rangka: { fail, baris }, aplikasi: { fail, baris }, peratusRangka }. */
export function kiraAplikasi(akar, app) {
  const cachePkg = new Map();
  const dilihat = new Set();
  const timbunan = failAkar(akar, app);
  const jumlah = { rangka: { fail: 0, baris: 0 }, aplikasi: { fail: 0, baris: 0 } };
  while (timbunan.length > 0) {
    const fail = timbunan.pop();
    if (dilihat.has(fail)) continue;
    dilihat.add(fail);
    const laluan = rel(akar, fail);
    let kumpulan;
    if (laluan.startsWith("packages/")) kumpulan = jumlah.rangka;
    else if (laluan.startsWith(`apps/${app}/`)) kumpulan = jumlah.aplikasi;
    else throw new Error(`${laluan}: reached from apps/${app} but is outside packages/ and apps/${app}/`);
    const teks = readFileSync(fail, "utf8");
    kumpulan.fail += 1;
    kumpulan.baris += kiraBaris(teks);
    if (!EXT_IKUT.has(extname(fail))) continue;
    for (const spesifier of cabutSpesifier(teks)) {
      const sasaran = selesaikan({ akar, app, dari: fail, spesifier, cachePkg });
      if (sasaran !== null && !dilihat.has(sasaran)) timbunan.push(sasaran);
    }
  }
  return { ...jumlah, peratusRangka: kiraPeratus(jumlah.rangka.baris, jumlah.aplikasi.baris) };
}

/** The object written to peratus.json. */
export function binaPeratus(akar, senarai = APLIKASI) {
  return Object.fromEntries(senarai.map((app) => [app, kiraAplikasi(akar, app)]));
}

/** The text of peratus.json for a repo root. */
export function janaPeratus(akar) {
  return siri(binaPeratus(akar));
}

if (adalahUtama(import.meta.url)) {
  process.exit(
    jalankanAlat({
      nama: "peratus-rangka",
      akar: akarRepo(),
      laluanKeluar: LALUAN_KELUAR,
      jana: janaPeratus,
      semak: process.argv.includes("--semak"),
    }),
  );
}

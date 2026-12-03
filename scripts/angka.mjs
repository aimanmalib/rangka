/**
 * angka.mjs — repo numbers for the README and the submission text (P14).
 * Node >= 22, ESM, no dependencies, no git calls (CI clones are shallow).
 *
 * Every number the jury documents quote comes from here, computed from the working tree:
 *
 *   node scripts/angka.mjs        one JSON object on stdout (keys sorted, 2-space indent)
 *   node scripts/angka.mjs --md   the same numbers as a Markdown table with a "Source" column
 *
 * The pure functions take file text or paths so tests can use fixtures in a temp dir.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { adalahUtama, akarRepo, siri } from "./xray-bersama.mjs";

/** Folders that are never searched for test files. */
const LANGKAU = new Set(["node_modules", ".next", "dist"]);

/** Sorted names of the entries of a folder, or [] when it does not exist. */
function senaraiNama(folder, jenis) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((e) => (jenis === "folder" ? e.isDirectory() : e.isFile()))
    .map((e) => e.name)
    .sort();
}

/** Number of files directly inside `folder` whose name matches `pola`. */
export function kiraFailDalam(folder, pola) {
  return senaraiNama(folder, "fail").filter((n) => pola.test(n)).length;
}

/** Relative paths (with "/") of every file under `folder` whose name matches `pola`, skipping LANGKAU. */
export function cariFail(folder, pola, awalan = "") {
  const hasil = [];
  if (!existsSync(folder)) return hasil;
  for (const e of readdirSync(folder, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!LANGKAU.has(e.name)) hasil.push(...cariFail(join(folder, e.name), pola, `${awalan}${e.name}/`));
    } else if (e.isFile() && pola.test(e.name)) {
      hasil.push(`${awalan}${e.name}`);
    }
  }
  return hasil.sort();
}

/**
 * Sum of the `kredit_dipakai` column of kredit.tsv (tab separated, header row).
 * Empty and non-numeric cells count 0 and their line numbers (1-based, header = line 1) go in `abaikan`.
 * Blank lines are not rows.
 */
export function kiraKredit(teks) {
  const baris = teks.split(/\r?\n/);
  const tajuk = (baris[0] ?? "").split("\t").map((s) => s.trim());
  const lajur = tajuk.indexOf("kredit_dipakai");
  if (lajur < 0) throw new Error("kredit.tsv has no kredit_dipakai column");
  let jumlah = 0;
  let bilBaris = 0;
  const abaikan = [];
  baris.slice(1).forEach((b, i) => {
    if (b.trim() === "") return;
    bilBaris += 1;
    const sel = (b.split("\t")[lajur] ?? "").trim();
    const nilai = sel === "" ? Number.NaN : Number(sel);
    if (Number.isFinite(nilai)) jumlah += nilai;
    else abaikan.push(i + 2);
  });
  return { abaikan, baris: bilBaris, jumlah: Math.round(jumlah * 100) / 100 };
}

/**
 * Tools the MCP server registers. Rule: a call `.registerTool("name", …)` (or the older `.tool("name", …)`)
 * whose first argument is a string literal, in a non-test .ts file under packages/mcp-rangka/src.
 * Comment lines are dropped first, so a commented-out registration is not counted.
 * @param {string[]} teksFail source texts
 */
export function kiraAlatMcp(teksFail) {
  let bil = 0;
  for (const teks of teksFail) {
    const kod = teks
      .split(/\r?\n/)
      .filter((b) => !/^\s*(?:\/\/|\*|\/\*)/.test(b))
      .join("\n");
    bil += [...kod.matchAll(/\.(?:registerTool|tool)\(\s*["'`][\w-]+["'`]/g)].length;
  }
  return bil;
}

/** Distinct `## R<n>` headings of a requirements.md (an `## Introduction` is not one). */
export function kiraKeperluan(teks) {
  return new Set([...teks.matchAll(/^## (R\d+)\b/gm)].map((m) => m[1])).size;
}

/**
 * Distinct correctness property ids of a design.md (P1, D1, X1 …).
 * An id counts when it is the first token of a numbered or bulleted item or a table row,
 * inside the "## … Correctness properties" section (up to the next `## ` heading).
 * Without such a heading (rangka-teras lists X1..X3 inside its X-ray section) the whole file is read.
 */
export function kiraSifat(teks) {
  const baris = teks.split(/\r?\n/);
  const mula = baris.findIndex((b) => /^##\s+.*correctness properties/i.test(b));
  let skop = baris;
  if (mula >= 0) {
    const tamat = baris.findIndex((b, i) => i > mula && /^##\s/.test(b));
    skop = baris.slice(mula + 1, tamat < 0 ? undefined : tamat);
  }
  const id = new Set();
  for (const b of skop) {
    const padan = /^\s*(?:\d+\.\s+|[-*+]\s+|\|\s*)\**([A-Z]{1,2}\d+)\b/.exec(b);
    if (padan) id.add(padan[1]);
  }
  return id.size;
}

/** Decision headings of docs/02-DECISIONS.md: lines of the form `## D<number>:` (distinct ids). */
export function kiraKeputusan(teks) {
  return new Set([...teks.matchAll(/^## (D\d+):/gm)].map((m) => m[1])).size;
}

/** Top-level task checkboxes (column 0 only; indented sub-tasks are not counted). */
export function kiraTugas(teks) {
  const semua = [...teks.matchAll(/^- \[( |x|X)\]/gm)];
  return { tugas: semua.length, tugasSiap: semua.filter((m) => m[1] !== " ").length };
}

/** Number of leaf values of a parsed JSON message file (nested objects flattened, arrays are leaves). */
export function kiraKunciDaun(nilai) {
  if (nilai !== null && typeof nilai === "object" && !Array.isArray(nilai)) {
    return Object.values(nilai).reduce((jumlah, v) => jumlah + kiraKunciDaun(v), 0);
  }
  return 1;
}

/**
 * Hook entries of a Kiro agent file: the sum of the lengths of the lists under its `hooks` object
 * (`agentSpawn`, `postToolUse`, `stop` …). A file without `hooks` counts 0; text that is not JSON throws.
 */
export function kiraHookEjen(teks) {
  let data;
  try {
    data = JSON.parse(teks);
  } catch {
    throw new Error("agent file is not valid JSON");
  }
  const hooks = data?.hooks;
  if (hooks === null || typeof hooks !== "object" || Array.isArray(hooks)) return 0;
  return Object.values(hooks).reduce((jumlah, senarai) => jumlah + (Array.isArray(senarai) ? senarai.length : 0), 0);
}

function bacaTeks(laluan) {
  return existsSync(laluan) ? readFileSync(laluan, "utf8") : null;
}

/** Per spec folder: requirements, properties, tasks. A missing file counts 0. */
function angkaSpec(akar) {
  const folderSpec = join(akar, ".kiro", "specs");
  const hasil = {};
  for (const nama of senaraiNama(folderSpec, "folder")) {
    const keperluan = bacaTeks(join(folderSpec, nama, "requirements.md"));
    const reka = bacaTeks(join(folderSpec, nama, "design.md"));
    const tugas = bacaTeks(join(folderSpec, nama, "tasks.md"));
    hasil[nama] = {
      keperluan: keperluan === null ? 0 : kiraKeperluan(keperluan),
      sifat: reka === null ? 0 : kiraSifat(reka),
      ...(tugas === null ? { tugas: 0, tugasSiap: 0 } : kiraTugas(tugas)),
    };
  }
  return hasil;
}

/** Pairs `mesej/ms.json` + `mesej/en.json` under apps/* and packages/*, and the leaf keys of the ms files. */
function angkaI18n(akar) {
  let pasangan = 0;
  let kunci = 0;
  for (const induk of ["apps", "packages"]) {
    for (const nama of senaraiNama(join(akar, induk), "folder")) {
      const ms = join(akar, induk, nama, "mesej", "ms.json");
      const en = join(akar, induk, nama, "mesej", "en.json");
      if (!existsSync(ms) || !existsSync(en)) continue;
      pasangan += 1;
      kunci += kiraKunciDaun(JSON.parse(readFileSync(ms, "utf8")));
    }
  }
  return { kunci, pasangan };
}

/** All numbers of the repo rooted at `akar`. */
export function kumpulAngka(akar) {
  const folderMcp = join(akar, "packages", "mcp-rangka", "src");
  const sumberMcp = cariFail(folderMcp, /\.ts$/)
    .filter((f) => !/\.test\.ts$/.test(f))
    .map((f) => readFileSync(join(folderMcp, f), "utf8"));
  const kredit = bacaTeks(join(akar, "docs", "kiro", "kredit.tsv"));
  const fail = ["apps", "packages", "scripts"].flatMap((d) => cariFail(join(akar, d), /\.test\.(?:ts|tsx|mjs)$/));
  const ejenRangka = bacaTeks(join(akar, ".kiro", "agents", "rangka.json"));
  const laluanPeratus = join(akar, "packages", "aplikasi", "src", "xray", "peratus.json");
  if (!existsSync(laluanPeratus))
    throw new Error("packages/aplikasi/src/xray/peratus.json is missing, run pnpm xray:jana");
  const keputusan = bacaTeks(join(akar, "docs", "02-DECISIONS.md"));
  return {
    aplikasi: senaraiNama(join(akar, "apps"), "folder").filter((n) =>
      existsSync(join(akar, "apps", n, "package.json")),
    ),
    dokumen: { keputusan: keputusan === null ? 0 : kiraKeputusan(keputusan) },
    i18n: angkaI18n(akar),
    kiro: {
      ejen: kiraFailDalam(join(akar, ".kiro", "agents"), /\.json$/),
      hookEjen: ejenRangka === null ? 0 : kiraHookEjen(ejenRangka),
      hooks: kiraFailDalam(join(akar, ".kiro", "hooks"), /\.json$/),
      kredit: kredit === null ? { abaikan: [], baris: 0, jumlah: 0 } : kiraKredit(kredit),
      mcpAlat: kiraAlatMcp(sumberMcp),
      sesiLog: kiraFailDalam(join(akar, "docs", "kiro", "sesi"), /\.md$/),
      steering: kiraFailDalam(join(akar, ".kiro", "steering"), /\.md$/),
    },
    peratusRangka: JSON.parse(readFileSync(laluanPeratus, "utf8")),
    spec: angkaSpec(akar),
    ujian: {
      e2e: kiraFailDalam(join(akar, "e2e"), /\.py$/),
      fail: fail.length,
      sifat: fail.filter((f) => /\.property\.test\.ts$/.test(f)).length,
    },
  };
}

/** Source (file or glob) of a number, by its dotted key path. */
export function sumberAngka(laluan) {
  const bahagian = laluan.split(".");
  if (bahagian[0] === "spec") {
    const fail = { keperluan: "requirements.md", sifat: "design.md" }[bahagian[2]] ?? "tasks.md";
    return `.kiro/specs/${bahagian[1]}/${fail}`;
  }
  const tetap = {
    aplikasi: "apps/*/package.json",
    "dokumen.keputusan": "docs/02-DECISIONS.md",
    "i18n.kunci": "apps/*/mesej/ms.json, packages/*/mesej/ms.json",
    "i18n.pasangan": "apps/*/mesej/{ms,en}.json, packages/*/mesej/{ms,en}.json",
    "kiro.ejen": ".kiro/agents/*.json",
    "kiro.hookEjen": ".kiro/agents/rangka.json",
    "kiro.hooks": ".kiro/hooks/*.json",
    "kiro.mcpAlat": "packages/mcp-rangka/src/**/*.ts",
    "kiro.sesiLog": "docs/kiro/sesi/*.md",
    "kiro.steering": ".kiro/steering/*.md",
    "ujian.e2e": "e2e/*.py",
    "ujian.fail": "{apps,packages,scripts}/**/*.test.{ts,tsx,mjs}",
    "ujian.sifat": "{apps,packages,scripts}/**/*.property.test.ts",
  };
  if (tetap[laluan]) return tetap[laluan];
  if (laluan.startsWith("kiro.kredit")) return "docs/kiro/kredit.tsv";
  if (laluan.startsWith("peratusRangka")) return "packages/aplikasi/src/xray/peratus.json";
  return "";
}

/** Leaves of a nested object as [dotted path, text] pairs; arrays become a comma list. */
function daun(nilai, awalan = "") {
  if (nilai !== null && typeof nilai === "object" && !Array.isArray(nilai)) {
    return Object.keys(nilai)
      .sort()
      .flatMap((k) => daun(nilai[k], awalan ? `${awalan}.${k}` : k));
  }
  return [[awalan, Array.isArray(nilai) ? nilai.join(", ") || "-" : String(nilai)]];
}

/** The numbers as a Markdown table, one row per number. */
export function jadualMd(angka) {
  const baris = daun(angka).map(([k, v]) => `| \`${k}\` | ${v} | \`${sumberAngka(k)}\` |`);
  return `${["| Number | Value | Source |", "|---|---|---|", ...baris].join("\n")}\n`;
}

function utama() {
  try {
    const angka = kumpulAngka(akarRepo());
    process.stdout.write(process.argv.includes("--md") ? jadualMd(angka) : siri(angka));
    return 0;
  } catch (ralat) {
    console.error(`angka: ${ralat instanceof Error ? ralat.message : String(ralat)}`);
    return 1;
  }
}

if (adalahUtama(import.meta.url)) process.exitCode = utama();

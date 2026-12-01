/**
 * bahagian-kiro.mjs — what Kiro wrote and what Claude Code edited, measured from the session logs (J3-2).
 * Node >= 22, ESM, no dependencies, no git calls (CI clones are shallow).
 *
 * Every number comes from `docs/kiro/sesi/*.md` and the working tree. Nothing is estimated.
 *
 *   node scripts/bahagian-kiro.mjs        one JSON object on stdout (keys sorted, 2-space indent)
 *   node scripts/bahagian-kiro.mjs --md   the same numbers as Markdown: a table, the paths Claude Code
 *                                         named, and the sessions where the postToolUse hook reported a failure
 *
 * Rules (each one is repeated next to the code that implements it):
 *   1. A log is every `*.md` file directly in docs/kiro/sesi/, sorted by name; its id is the name without `.md`.
 *   2. A log has KIRO, CLAUDE and HOOK sections (bullet and heading forms, joined in file order). HOOK bullets
 *      also include the labels `Hook output`, `Hook log`, `Hooks — honest status`, and the plain bullets
 *      `- Hook note:` and `- Hook log:` (up to the next `- ` or `## ` line, or a blank line).
 *      Inline form: the text `Hook log:` or `Hook output:` anywhere in a line, at the line start or preceded by
 *      whitespace (the character before that whitespace not `-` and not a backtick), and not inside a code span,
 *      starts a HOOK section: the rest of that line from the label, then the following lines up to a blank line
 *      or a line starting with `- ` or `## ` (a line already in the section through another form is kept whole).
 *      A log mentions the hook (`hook.logPostToolUse`) with a `## Hook…` heading section, or a HOOK section
 *      containing `postToolUse`, `agent hooks` or `[kait]`. `hook.logGagal` also reads the Malay `masalah`
 *      and the words `timeout` / `timeouts`, and ignores a count of zero (`0 "problems"`, `0 problems`,
 *      `0 masalah`, `0 failed`, `0 timeouts`).
 *   3. A code span is text between single backticks on one line; a product path is a code span without
 *      whitespace that starts with apps/, packages/, powers/ or .kiro/specs/. A FILE path does not end with "/"
 *      has none of `*{}` and is not an existing directory under the repo root (a path that does not exist,
 *      such as a deleted file, stays a FILE path); every other product path is a SHORT form, listed but never expanded.
 *   4. The numbers are described in `kumpulBahagian` and `jadualMd`.
 *
 * The pure functions take text, so tests use fixtures in a temp dir.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { adalahUtama, akarRepo, siri } from "./xray-bersama.mjs";

/** Rule 4: roots counted by `produk.failKini`, and the folders never entered. */
const AKAR_PRODUK = ["apps", "packages", "powers", ".kiro/specs"];
const LANGKAU = new Set(["node_modules", ".next", "dist", ".turbo"]);

/** Rule 3: a product path starts with one of these. */
const AWALAN_PRODUK = ["apps/", "packages/", "powers/", ".kiro/specs/"];

/**
 * Rule 2: where each section starts. A bullet label is the text between a line-start `- **` and the first
 * `:**` on that line; with a trailing parenthetical ` (…)` removed it must equal one of the labels below.
 * A heading section starts with a heading that begins with one of the heading prefixes.
 */
const LABEL_KIRO = ["Files written by Kiro", "File written by Kiro"];
const TAJUK_KIRO = ["## Files written by Kiro"];
const LABEL_CLAUDE = ["Edited by Claude Code"];
const TAJUK_CLAUDE = ["## Edited by Claude Code"];
const LABEL_HOOK = [
  "What the hooks caught",
  "Hook note",
  "Kiro features used",
  "Hook output",
  "Hook log",
  "Hooks — honest status",
];
const TAJUK_HOOK = ["## Hook"];
/** Rule 2: a plain (non-bold) bullet that also starts a HOOK section. */
const AWALAN_HOOK_BIASA = ["- Hook note:", "- Hook log:"];

/** Rule 4 (`hook.logGagal`): the hook reported a failing check (English and Malay words). */
const POLA_GAGAL = /\bproblems\b|\bmasalah\b|\bfail(?:s|ed|ing|ures?)?\b|\bred\b|timed out|\btimeouts?\b/i;
/** Rule 4: a count of zero is not a failure; these are removed from the text before the failure test. */
const POLA_SIFAR = /\b0 (?:"(?:problems|masalah|failed)"|(?:problems|masalah|failed|timeouts?)\b)/gi;
/** Rule 3: in a HOOK section these words mean the log mentions the hook. */
const POLA_SEBUT_HOOK = /postToolUse|agent hooks|\[kait\]/;

/** Longest `baris` in characters, the cut mark included. */
const HAD_BARIS = 160;

const mulaDengan = (baris, awalan) => awalan.some((a) => baris.startsWith(a));

/** Rule 2: the label of a bullet line (between `- **` and the first `:**`, trailing ` (…)` removed), or null. */
export function labelBullet(baris) {
  if (!baris.startsWith("- **")) return null;
  const akhir = baris.indexOf(":**", 4);
  if (akhir < 0) return null;
  return baris.slice(4, akhir).replace(/ \([^)]*\)$/, "");
}

/**
 * Rule 2, bullet form: a line whose label is one of `label`, up to (not including) the next line that
 * starts with `- **` or `## `, or a blank line. Adds the line indexes to `hasil`.
 */
function ambilBullet(baris, label, hasil) {
  baris.forEach((b, i) => {
    const l = labelBullet(b);
    if (l === null || !label.includes(l)) return;
    hasil.add(i);
    for (let j = i + 1; j < baris.length; j += 1) {
      const b2 = baris[j];
      if (b2.trim() === "" || b2.startsWith("- **") || b2.startsWith("## ")) break;
      hasil.add(j);
    }
  });
}

/**
 * Rule 2, plain form: a non-bold bullet starting with one of `awalan`, up to (not including) the next
 * line that starts with `- ` or `## `, or a blank line.
 */
function ambilBiasa(baris, awalan, hasil) {
  baris.forEach((b, i) => {
    if (!mulaDengan(b, awalan)) return;
    hasil.add(i);
    for (let j = i + 1; j < baris.length; j += 1) {
      const b2 = baris[j];
      if (b2.trim() === "" || b2.startsWith("- ") || b2.startsWith("## ")) break;
      hasil.add(j);
    }
  });
}

/** Rule 2, heading form: from the heading line up to (not including) the next `## ` heading. */
function ambilTajuk(baris, awalan, hasil) {
  let ada = false;
  baris.forEach((b, i) => {
    if (!mulaDengan(b, awalan)) return;
    ada = true;
    hasil.add(i);
    for (let j = i + 1; j < baris.length && !baris[j].startsWith("## "); j += 1) hasil.add(j);
  });
  return ada;
}

/** Rule 2, inline form: a label `Hook log:` / `Hook output:` in the text of a line. */
const POLA_LABEL_SEJARI = /Hook (?:log|output):/g;

/**
 * Rule 2, inline form: a label that is at the start of a line or preceded by whitespace, where the character
 * before that whitespace is not `-` and not a backtick, and that is not inside a code span, starts a section:
 * the rest of that line from the label, plus the following lines up to (not including) a blank line or a line
 * starting with `- ` or `## `. Returns a Map of line index to the column where its text starts (0 = whole line).
 */
function ambilSejari(baris, hasil) {
  const potong = new Map();
  baris.forEach((b, i) => {
    const span = [...b.matchAll(/`[^`]+`/g)].map((m) => [m.index, m.index + m[0].length]);
    for (const m of b.matchAll(POLA_LABEL_SEJARI)) {
      const p = m.index;
      if (span.some(([a, z]) => p >= a && p < z)) continue;
      if (p > 0) {
        if (!/\s/.test(b[p - 1])) continue;
        let q = p - 1;
        while (q >= 0 && /\s/.test(b[q])) q -= 1;
        if (q >= 0 && (b[q] === "-" || b[q] === "`")) continue;
      }
      if (!hasil.has(i) && !potong.has(i)) potong.set(i, p);
      hasil.add(i);
      for (let j = i + 1; j < baris.length; j += 1) {
        const b2 = baris[j];
        if (b2.trim() === "" || b2.startsWith("- ") || b2.startsWith("## ")) break;
        hasil.add(j);
      }
      break;
    }
  });
  return potong;
}

/** Lines `{ no, teks }` of a set of indexes, in file order (a line in two forms is kept once). */
function garisDari(baris, indeks, potong = new Map()) {
  return [...indeks].sort((a, b) => a - b).map((i) => ({ no: i + 1, teks: baris[i].slice(potong.get(i) ?? 0) }));
}

/**
 * Rule 2: the KIRO, CLAUDE and HOOK sections of one log, as lines `{ no, teks }`.
 * `adaTajukHooks` is true when the log has a `## Hook…` heading section (`## Hooks`, `## Hook lines`, `## Hook output`).
 */
export function pisahBahagian(teks) {
  const baris = teks.split(/\r?\n/);
  const kiro = new Set();
  const claude = new Set();
  const hook = new Set();
  ambilBullet(baris, LABEL_KIRO, kiro);
  ambilTajuk(baris, TAJUK_KIRO, kiro);
  ambilBullet(baris, LABEL_CLAUDE, claude);
  ambilTajuk(baris, TAJUK_CLAUDE, claude);
  ambilBullet(baris, LABEL_HOOK, hook);
  ambilBiasa(baris, AWALAN_HOOK_BIASA, hook);
  const adaTajukHooks = ambilTajuk(baris, TAJUK_HOOK, hook);
  const potongHook = ambilSejari(baris, hook);
  return {
    adaTajukClaude: claude.size > 0,
    adaTajukHooks,
    claude: garisDari(baris, claude),
    hook: garisDari(baris, hook, potongHook),
    kiro: garisDari(baris, kiro),
  };
}

/** Rule 3: the code spans of one line (text between a pair of single backticks). */
export function ambilSpan(baris) {
  return [...baris.matchAll(/(?<!`)`([^`]+)`(?!`)/g)].map((m) => m[1]);
}

/** Rule 3: is this code span a product path (no whitespace, known prefix)? */
export function adalahLaluanProduk(span) {
  return !/\s/.test(span) && mulaDengan(span, AWALAN_PRODUK);
}

/** Rule 3: a predicate "is this repo-relative path an existing directory under `akar`?"; a missing path is not. */
export function folderDi(akar) {
  return (laluan) => {
    try {
      return statSync(join(akar, laluan)).isDirectory();
    } catch {
      return false;
    }
  };
}

/**
 * Rule 3: a FILE path is a product path that does not end with "/", has none of `*{}`, and is not an
 * existing directory (`adalahFolder`, default: nothing is a folder). A path that does not exist stays a FILE path.
 */
export function adalahLaluanFail(span, adalahFolder = () => false) {
  return adalahLaluanProduk(span) && !span.endsWith("/") && !/[*{}]/.test(span) && !adalahFolder(span);
}

/** Rule 4 (`claude.sebutan`): a source line trimmed, leading `- ` removed, cut to 160 characters with `…`. */
export function ringkasBaris(baris) {
  const bersih = baris.trim().replace(/^- /, "");
  return bersih.length > HAD_BARIS ? `${bersih.slice(0, HAD_BARIS - 1)}…` : bersih;
}

/** Rule 4: every product path of a CLAUDE section, in appearance order, duplicates removed. */
export function sebutanClaude(garis, log, adalahFolder) {
  const lihat = new Set();
  const hasil = [];
  for (const { teks } of garis) {
    for (const span of ambilSpan(teks)) {
      if (!adalahLaluanProduk(span) || lihat.has(span)) continue;
      lihat.add(span);
      hasil.push({
        baris: ringkasBaris(teks),
        bentuk: adalahLaluanFail(span, adalahFolder) ? "fail" : "pendek",
        laluan: span,
        log,
      });
    }
  }
  return hasil;
}

/** What one log says: FILE paths and short forms of Kiro, paths of Claude Code, hook facts. */
export function analisaLog(id, teks, adalahFolder) {
  const b = pisahBahagian(teks);
  const spanKiro = b.kiro.flatMap((g) => ambilSpan(g.teks));
  const teksHook = b.hook.map((g) => g.teks).join("\n");
  return {
    adaClaude: b.adaTajukClaude,
    failKiro: [...new Set(spanKiro.filter((s) => adalahLaluanFail(s, adalahFolder)))],
    hookGagal: POLA_GAGAL.test(teksHook.replace(POLA_SIFAR, "")),
    hookSebut: b.adaTajukHooks || POLA_SEBUT_HOOK.test(teksHook),
    id,
    pendekKiro: spanKiro.some((s) => !adalahLaluanFail(s, adalahFolder)),
    sebutanClaude: sebutanClaude(b.claude, id, adalahFolder),
  };
}

/** Rule 4 (`produk.failKini`): files under the product roots, folders in LANGKAU skipped. */
export function kiraFailKini(akar) {
  const kira = (folder) => {
    if (!existsSync(folder)) return 0;
    let jumlah = 0;
    for (const e of readdirSync(folder, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (!LANGKAU.has(e.name)) jumlah += kira(join(folder, e.name));
      } else if (e.isFile()) jumlah += 1;
    }
    return jumlah;
  };
  return AKAR_PRODUK.reduce((j, d) => j + kira(join(akar, d)), 0);
}

/** Rule 1: ids and texts of the logs directly in docs/kiro/sesi/, sorted by name. */
function bacaLog(akar) {
  const folder = join(akar, "docs", "kiro", "sesi");
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".md"))
    .map((e) => e.name)
    .sort()
    .map((nama) => ({ id: nama.slice(0, -3), teks: readFileSync(join(folder, nama), "utf8") }));
}

function adaFail(akar, laluan) {
  try {
    return statSync(join(akar, laluan)).isFile();
  } catch {
    return false;
  }
}

/** All numbers of the repo rooted at `akar`. */
export function kumpulBahagian(akar) {
  const adalahFolder = folderDi(akar);
  const log = bacaLog(akar).map((l) => analisaLog(l.id, l.teks, adalahFolder));
  const failKiro = [...new Set(log.flatMap((l) => l.failKiro))].sort();
  const sebutan = log.flatMap((l) => l.sebutanClaude);
  return {
    claude: {
      failBerbeza: new Set(sebutan.filter((s) => s.bentuk === "fail").map((s) => s.laluan)).size,
      logBahagian: log.filter((l) => l.adaClaude).length,
      sebutan,
    },
    hook: {
      logGagal: log.filter((l) => l.hookSebut && l.hookGagal).map((l) => l.id),
      logPostToolUse: log.filter((l) => l.hookSebut).length,
    },
    kiro: {
      failDinamai: failKiro.length,
      failDinamaiMasihAda: failKiro.filter((f) => adaFail(akar, f)).length,
      logBentukPendek: log.filter((l) => l.pendekKiro).length,
    },
    produk: { failKini: kiraFailKini(akar) },
    sesi: { log: log.length },
  };
}

/** Escape a table cell. */
const sel = (teks) => String(teks).replaceAll("|", "\\|");

/** The numbers as Markdown: measures table, Claude Code paths, failing hook sessions. */
export function jadualMd(angka) {
  const baris = [
    ["sesi.log", angka.sesi.log, "Files `*.md` directly in `docs/kiro/sesi/`."],
    [
      "produk.failKini",
      angka.produk.failKini,
      "Files now under `apps/`, `packages/`, `powers/` and `.kiro/specs/` (not `node_modules`, `.next`, `dist`, `.turbo`).",
    ],
    [
      "kiro.failDinamai",
      angka.kiro.failDinamai,
      "Distinct file paths named in the Kiro sections of the logs; folders, globs and brace lists are not counted as files.",
    ],
    [
      "kiro.failDinamaiMasihAda",
      angka.kiro.failDinamaiMasihAda,
      "Of those, the files that exist in the working tree now.",
    ],
    [
      "kiro.logBentukPendek",
      angka.kiro.logBentukPendek,
      "Logs whose Kiro section has a code span that is not a file path (a short name or a folder); their files cannot be counted exactly from the text.",
    ],
    ["claude.logBahagian", angka.claude.logBahagian, 'Logs with an "Edited by Claude Code" section.'],
    [
      "claude.sebutan",
      angka.claude.sebutan.length,
      "Product paths (file or short form) in those sections, once per log; listed below.",
    ],
    ["claude.failBerbeza", angka.claude.failBerbeza, "Distinct file paths among them."],
    [
      "hook.logPostToolUse",
      angka.hook.logPostToolUse,
      "Logs that have a `## Hook…` heading section, or whose hook section (bullet, heading or inline `Hook log:` / `Hook output:` sentence) mentions `postToolUse`, `agent hooks` or `[kait]`.",
    ],
    [
      "hook.logGagal",
      angka.hook.logGagal.length,
      'Of those, logs whose hook section says problems, masalah, fail, red, timed out or timeout; a count of zero ("0 problems", "0 masalah", "0 failed", "0 timeouts") does not count (listed below).',
    ],
  ].map(([k, v, r]) => `| \`${k}\` | ${v} | ${sel(r)} |`);
  const sebutan = angka.claude.sebutan.map(
    (s) => `| ${sel(s.log)} | \`${sel(s.laluan)}\` | ${s.bentuk} | ${sel(s.baris)} |`,
  );
  return `${[
    "| Measure | Value | Rule |",
    "|---|---|---|",
    ...baris,
    "",
    '#### Paths Claude Code named in its "Edited by Claude Code" sections',
    "",
    "| Log | Path | Form | Line |",
    "|---|---|---|---|",
    ...sebutan,
    "",
    "#### Sessions where the postToolUse hook reported a failing check",
    "",
    angka.hook.logGagal.join(", "),
  ].join("\n")}\n`;
}

function utama() {
  try {
    const angka = kumpulBahagian(akarRepo());
    process.stdout.write(process.argv.includes("--md") ? jadualMd(angka) : siri(angka));
    return 0;
  } catch (ralat) {
    console.error(`bahagian-kiro: ${ralat instanceof Error ? ralat.message : String(ralat)}`);
    return 1;
  }
}

if (adalahUtama(import.meta.url)) process.exitCode = utama();

/**
 * asal-usul.mjs — which Kiro session first built each skeleton block (R10, X-ray).
 * Node >= 22, ESM, no dependencies.
 *
 * Reads: packages/aplikasi/src/xray/kawasan.json (hand-curated regions), docs/kiro/sesi/*.md, docs/kiro/kredit.tsv.
 * Writes: packages/aplikasi/src/xray/asal-usul.json (deterministic: sorted keys, no timestamps).
 *
 *   node scripts/asal-usul.mjs           write the file
 *   node scripts/asal-usul.mjs --semak   compare with the committed file, exit 1 "run pnpm xray:jana" when different
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { adalahUtama, akarRepo, jalankanAlat, siri } from "./xray-bersama.mjs";

export const LALUAN_KAWASAN = "packages/aplikasi/src/xray/kawasan.json";
export const LALUAN_KELUAR = "packages/aplikasi/src/xray/asal-usul.json";
const FOLDER_LOG = "docs/kiro/sesi";
const FAIL_KREDIT = "docs/kiro/kredit.tsv";

/**
 * Session id from a log file name: everything before the first "-<lowercase letter>".
 * "P4b-1-kerangka-ui.md" → "P4b-1".
 */
export function idSesi(namaFail) {
  const asas = namaFail.replace(/\.md$/, "");
  const padan = /-[a-z]/.exec(asas);
  return padan ? asas.slice(0, padan.index) : asas;
}

/** [phase, suffix letters, session number] of an id like "P4b-10"; null when the id has another shape. */
export function urutanId(id) {
  const padan = /^P(\d+)([a-z]*)(?:-(\d+))?$/.exec(id);
  if (!padan) return null;
  return [Number(padan[1]), padan[2], padan[3] === undefined ? -1 : Number(padan[3])];
}

/** Compare two log entries { id, log }: phase, suffix ("" < "b" < "c"), session number, file path. Odd ids go last. */
export function banding(a, b) {
  const ua = urutanId(a.id);
  const ub = urutanId(b.id);
  if (ua && ub) {
    if (ua[0] !== ub[0]) return ua[0] - ub[0];
    if (ua[1] !== ub[1]) return ua[1] < ub[1] ? -1 : 1;
    if (ua[2] !== ub[2]) return ua[2] - ub[2];
  } else if (ua || ub) {
    return ua ? -1 : 1;
  }
  if (a.log === b.log) return 0;
  return a.log < b.log ? -1 : 1;
}

/** Only the text before a "## Prompt" heading counts: a prompt names files Kiro did not write. */
export function potongSebelumPrompt(teks) {
  const padan = /^##\s+Prompt/m.exec(teks);
  return padan ? teks.slice(0, padan.index) : teks;
}

// "**Credits:** **0.95**", "Credits: 1.40", "kredit 6.65 (38.41 → 45.06)", "Kredit (`/usage` …): 3.53",
// "Credits: see P5b-1: **4.76**", "Credits: P9-55 **6.18**". A label followed by something else gives no match.
const POLA_KREDIT =
  /\b(?:credits?|kredit)\b(?:\s*\([^)\n]*\))?[:*\s]*(?:(?:see\s+)?P\d[\w-]*:?[:*\s]*)?(\d+(?:\.\d+)?)(?!\w)/gi;

/** Credits stated in a log text, or null. Takes the first label that is followed by a number. */
export function kreditDaripadaLog(teks) {
  for (const padan of teks.matchAll(POLA_KREDIT)) {
    const nilai = Number(padan[1]);
    if (Number.isFinite(nilai)) return nilai;
  }
  return null;
}

/**
 * Credits per id from kredit.tsv (columns found by header name: `potongan`, `kredit_dipakai`).
 * An id on two rows is ambiguous and maps to null: no guessing.
 * @returns {Map<string, number | null>}
 */
export function bacaKreditTsv(teks) {
  const peta = new Map();
  const baris = teks.split(/\r?\n/).filter((b) => b.trim() !== "");
  const kepala = (baris[0] ?? "").split("\t");
  const iId = kepala.indexOf("potongan");
  const iKredit = kepala.indexOf("kredit_dipakai");
  if (iId < 0 || iKredit < 0) return peta;
  for (const b of baris.slice(1)) {
    const sel = b.split("\t");
    const id = (sel[iId] ?? "").trim();
    const teksKredit = (sel[iKredit] ?? "").trim();
    if (id === "") continue;
    const nilai = teksKredit === "" ? Number.NaN : Number(teksKredit);
    if (peta.has(id)) peta.set(id, null);
    else peta.set(id, Number.isFinite(nilai) ? nilai : null);
  }
  return peta;
}

/** True when `token` is in `teks` as a whole word (not inside a longer name) and with the same case. */
export function mengandungiToken(teks, token) {
  const selamat = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z0-9_])${selamat}(?![A-Za-z0-9_])`).test(teks);
}

/** Every session log, in chronological order: { id, log (repo-relative), kredit, teks (before "## Prompt") }. */
export function bacaLogSesi(akar) {
  const folder = join(akar, FOLDER_LOG);
  const fail = join(akar, FAIL_KREDIT);
  const tsv = existsSync(fail) ? bacaKreditTsv(readFileSync(fail, "utf8")) : new Map();
  const log = readdirSync(folder)
    .filter((nama) => nama.endsWith(".md"))
    .map((nama) => {
      const teks = potongSebelumPrompt(readFileSync(join(folder, nama), "utf8"));
      const id = idSesi(nama);
      return { id, log: `${FOLDER_LOG}/${nama}`, kredit: kreditDaripadaLog(teks) ?? tsv.get(id) ?? null, teks };
    });
  return log.sort(banding);
}

function semakKawasan(kawasan) {
  if (!Array.isArray(kawasan) || kawasan.length === 0) throw new Error("kawasan.json must be a non-empty array");
  const dilihat = new Set();
  for (const k of kawasan) {
    const nama = typeof k?.kunci === "string" ? k.kunci : "";
    if (nama === "") throw new Error("a region has no kunci");
    if (dilihat.has(nama)) throw new Error(`region "${nama}" is listed twice`);
    dilihat.add(nama);
    for (const medan of ["fail", "cari"]) {
      const senarai = k[medan];
      if (!Array.isArray(senarai) || senarai.length === 0 || senarai.some((s) => typeof s !== "string" || s === "")) {
        throw new Error(`region "${nama}": "${medan}" must be a non-empty list of strings`);
      }
    }
    if (typeof k.spec !== "string" || k.spec === "") throw new Error(`region "${nama}": "spec" is missing`);
  }
}

/** The object written to asal-usul.json. Throws an Error naming the region when a file or a log is missing. */
export function binaAsalUsul(akar) {
  const kawasan = JSON.parse(readFileSync(join(akar, LALUAN_KAWASAN), "utf8"));
  semakKawasan(kawasan);
  const log = bacaLogSesi(akar);
  const hasil = {};
  for (const k of kawasan) {
    for (const f of k.fail) {
      if (!existsSync(join(akar, f))) throw new Error(`region "${k.kunci}": file does not exist: ${f}`);
    }
    const sesi = log
      .filter((l) => k.cari.some((token) => mengandungiToken(l.teks, token)))
      .map(({ id, log: laluan, kredit }) => ({ id, log: laluan, kredit }));
    if (sesi.length === 0) {
      throw new Error(`region "${k.kunci}": no session log mentions any of ${k.cari.join(", ")}`);
    }
    hasil[k.kunci] = { fail: k.fail, pertama: sesi[0], sesi, spec: k.spec };
  }
  return { kawasan: hasil };
}

/** The text of asal-usul.json for a repo root. */
export function janaAsalUsul(akar) {
  return siri(binaAsalUsul(akar));
}

if (adalahUtama(import.meta.url)) {
  process.exit(
    jalankanAlat({
      nama: "asal-usul",
      akar: akarRepo(),
      laluanKeluar: LALUAN_KELUAR,
      jana: janaAsalUsul,
      semak: process.argv.includes("--semak"),
    }),
  );
}

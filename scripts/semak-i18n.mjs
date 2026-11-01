/**
 * semak-i18n.mjs — semak padanan kunci BM/EN merentas repo.
 * Node >= 22, ESM, tanpa kebergantungan luaran.
 *
 * Eksport:
 *   semak(akar: string): Promise<Masalah[]>
 *
 * Jalankan terus:
 *   node scripts/semak-i18n.mjs [folder-akar]
 */

import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

// ---------------------------------------------------------------------------
// Jenis
// ---------------------------------------------------------------------------

/**
 * @typedef {{ fail: string, kunci: string, jenis: "tiada-dalam-en" | "tiada-dalam-ms" | "kosong" | "json-rosak" }} Masalah
 */

// ---------------------------------------------------------------------------
// Pembantu
// ---------------------------------------------------------------------------

/** Folder yang harus dilangkau semasa meninjau pokok direktori. */
const LANGKAU = new Set(["node_modules", ".next", "dist", ".git", "coverage", "test-results", "playwright-report"]);

/**
 * Ratakan objek bersarang kepada kunci bertitik.
 * Contoh: { a: { b: "c" } } → { "a.b": "c" }
 *
 * @param {unknown} obj
 * @param {string} awalan
 * @returns {Record<string, string>}
 */
function ratakan(obj, awalan = "") {
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
    return awalan ? { [awalan]: String(obj ?? "") } : {};
  }

  /** @type {Record<string, string>} */
  const hasil = {};
  for (const [k, v] of Object.entries(/** @type {Record<string, unknown>} */ (obj))) {
    const kunciBaru = awalan ? `${awalan}.${k}` : k;
    if (typeof v === "object" && v !== null && !Array.isArray(v)) {
      Object.assign(hasil, ratakan(v, kunciBaru));
    } else {
      hasil[kunciBaru] = String(v ?? "");
    }
  }
  return hasil;
}

/**
 * Cuba hurai JSON; kembalikan { ok: true, data } atau { ok: false }.
 *
 * @param {string} teks
 * @returns {{ ok: true, data: unknown } | { ok: false }}
 */
function uraiJson(teks) {
  try {
    return { ok: true, data: JSON.parse(teks) };
  } catch {
    return { ok: false };
  }
}

/**
 * Senaraikan semua subdirektori secara rekursif, langkau folder dalam LANGKAU.
 *
 * @param {string} dir
 * @returns {AsyncGenerator<string>}
 */
async function* jelajah(dir) {
  let entri;
  try {
    entri = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const e of entri) {
    if (!e.isDirectory()) continue;
    if (LANGKAU.has(e.name)) continue;
    const penuh = join(dir, e.name);
    yield penuh;
    yield* jelajah(penuh);
  }
}

// ---------------------------------------------------------------------------
// Fungsi utama yang dieksport
// ---------------------------------------------------------------------------

/**
 * Semak padanan kunci BM/EN dalam semua pasangan ms.json + en.json di bawah `akar`.
 *
 * @param {string} akar - Laluan akar repo atau mana-mana direktori.
 * @returns {Promise<{ masalah: Masalah[], bilPasangan: number }>}
 */
export async function semak(akar) {
  /** @type {string[]} */
  const folderYangAda = [akar];

  for await (const sub of jelajah(akar)) {
    folderYangAda.push(sub);
  }

  /** @type {Masalah[]} */
  const masalah = [];
  let bilPasangan = 0;

  for (const folder of folderYangAda) {
    const lalMs = join(folder, "ms.json");
    const lalEn = join(folder, "en.json");

    // Periksa sama ada kedua-dua fail wujud
    let tekstMs, tekstEn;
    try {
      tekstMs = await readFile(lalMs, "utf8");
    } catch {
      continue; // tiada ms.json dalam folder ini
    }
    try {
      tekstEn = await readFile(lalEn, "utf8");
    } catch {
      continue; // tiada en.json dalam folder ini
    }

    bilPasangan++;
    const namparanRelatif = relative(akar, folder) || ".";

    // Hurai JSON
    const hasilMs = uraiJson(tekstMs);
    const hasilEn = uraiJson(tekstEn);

    if (!hasilMs.ok) {
      masalah.push({ fail: `${namparanRelatif}/ms.json`, kunci: "(akar)", jenis: "json-rosak" });
    }
    if (!hasilEn.ok) {
      masalah.push({ fail: `${namparanRelatif}/en.json`, kunci: "(akar)", jenis: "json-rosak" });
    }
    if (!hasilMs.ok || !hasilEn.ok) continue;

    // Ratakan kunci
    const kunciMs = ratakan(hasilMs.data);
    const kunciEn = ratakan(hasilEn.data);

    const semuaKunci = new Set([...Object.keys(kunciMs), ...Object.keys(kunciEn)]);

    for (const k of semuaKunci) {
      const adaMs = Object.hasOwn(kunciMs, k);
      const adaEn = Object.hasOwn(kunciEn, k);

      if (!adaEn) {
        masalah.push({ fail: namparanRelatif, kunci: k, jenis: "tiada-dalam-en" });
        continue;
      }
      if (!adaMs) {
        masalah.push({ fail: namparanRelatif, kunci: k, jenis: "tiada-dalam-ms" });
        continue;
      }

      // Semak nilai kosong
      if (!kunciMs[k].trim()) {
        masalah.push({ fail: `${namparanRelatif}/ms.json`, kunci: k, jenis: "kosong" });
      }
      if (!kunciEn[k].trim()) {
        masalah.push({ fail: `${namparanRelatif}/en.json`, kunci: k, jenis: "kosong" });
      }
    }
  }

  return { masalah, bilPasangan };
}

// ---------------------------------------------------------------------------
// Titik masuk CLI
// ---------------------------------------------------------------------------

/** Penerangan mesej masalah dalam Bahasa Melayu. */
function huraikanJenis(jenis) {
  switch (jenis) {
    case "tiada-dalam-en":
      return "tiada dalam en.json";
    case "tiada-dalam-ms":
      return "tiada dalam ms.json";
    case "kosong":
      return "nilai kosong";
    case "json-rosak":
      return "JSON rosak";
    default:
      return jenis;
  }
}

// Jalankan hanya apabila fail ini adalah skrip utama
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const akarHujah = process.argv[2];
  // Laluan lalai: ibu bapa folder scripts/ (akar repo)
  const akar = akarHujah ? akarHujah : new URL("..", import.meta.url).pathname.replace(/\/$/, "");

  const { masalah, bilPasangan } = await semak(akar);

  if (bilPasangan === 0) {
    console.error("semak-i18n: tiada pasangan ms.json + en.json ditemui.");
    process.exit(1);
  }

  for (const m of masalah) {
    console.error(`[${m.fail}] kunci "${m.kunci}" — ${huraikanJenis(m.jenis)}`);
  }

  const ringkasan =
    masalah.length === 0
      ? `semak-i18n: ${bilPasangan} pasangan, 0 masalah`
      : `semak-i18n: ${bilPasangan} pasangan, ${masalah.length} masalah ditemui`;

  console.log(ringkasan);
  process.exit(masalah.length > 0 ? 1 : 0);
}

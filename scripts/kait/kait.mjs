#!/usr/bin/env node
// Hook helper for the Rangka agent (CLI) and IDE hooks. Never blocks a write.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const fail = fileURLToPath(import.meta.url);
const akar = resolve(dirname(fail), "..", "..");

const relatif = (p, cwd) => {
  const s = String(p).replaceAll("\\", "/");
  const c = `${cwd.replaceAll("\\", "/").replace(/\/+$/, "")}/`;
  return (s.startsWith(c) ? s.slice(c.length) : s).replace(/^\.\//, "");
};

/** Repo-relative file paths written by a hook event (CLI or IDE shape). */
export function laluanDariAcara(json, cwd = process.cwd()) {
  let e = json;
  if (typeof json === "string") {
    try {
      e = JSON.parse(json);
    } catch {
      return [];
    }
  }
  if (!e || typeof e !== "object") return [];
  const ti = e.tool_input && typeof e.tool_input === "object" ? e.tool_input : {};
  const ops = Array.isArray(ti.ops) ? ti.ops.map((o) => o?.path) : [];
  const semua = [ti.path, ti.file_path, ...ops, e.filePath]
    .filter((p) => typeof p === "string" && p !== "")
    .map((p) => relatif(p, cwd));
  return [...new Set(semua)];
}

/** Which checks apply to these paths. */
export function pilihSemakan(laluan, konfig) {
  const mesej = new RegExp(konfig.mesej);
  const pakej = new RegExp(konfig.pakej);
  return {
    i18n: laluan.some((p) => mesej.test(p)),
    vitest: laluan.some((p) => pakej.test(p)),
  };
}

const folderPakej = (p) => p.split("/").slice(0, 2).join("/");

function jalan(argv) {
  const r = spawnSync(argv[0], argv.slice(1), { cwd: akar, encoding: "utf8" });
  const teks = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
  const ralat = r.error ? `${r.error.message}\n` : "";
  return { ok: r.status === 0 && !r.error, teks: `${ralat}${teks}`.trim() };
}

const potong = (teks, had) => teks.split("\n").slice(-had).join("\n");
const cetak = (teks) => {
  for (const baris of teks.split("\n")) console.log(`[kait] ${baris}`);
};

const semakI18n = (konfig) => {
  const had = konfig.hadBarisOutput;
  const r = jalan(konfig.i18nArahan);
  return r.ok ? "i18n: OK" : `i18n: problems\n${potong(r.teks, had)}`;
};

const semakTaip = (konfig) => {
  const had = konfig.hadBarisOutput;
  const r = jalan(konfig.typecheckArahan);
  return r.ok ? "typecheck: OK" : `typecheck: problems\n${potong(r.teks, had)}`;
};

function selepasTulis(laluan, konfig) {
  const pilih = pilihSemakan(laluan, konfig);
  const had = konfig.hadBarisOutput;
  const hasil = [];
  if (pilih.i18n) hasil.push(semakI18n(konfig));
  if (pilih.vitest) {
    const folder = [...new Set(laluan.filter((p) => new RegExp(konfig.pakej).test(p)).map(folderPakej))];
    const r = jalan([...konfig.vitestArahan, ...folder]);
    hasil.push(
      r.ok ? `vitest ${folder.join(" ")}: OK` : `vitest ${folder.join(" ")}: problems\n${potong(r.teks, had)}`,
    );
  }
  if (hasil.length) cetak(hasil.join("\n"));
}

function main(argv) {
  const konfig = JSON.parse(readFileSync(resolve(dirname(fail), "konfig.json"), "utf8"));
  const [mod, arg] = argv;
  if (mod === "mula") return cetak(semakI18n(konfig));
  if (mod === "tamat") {
    return cetak(`${semakI18n(konfig)}\n${semakTaip(konfig)}`);
  }
  if (mod === "selepas-tulis") {
    return selepasTulis(laluanDariAcara(readFileSync(0, "utf8"), akar), konfig);
  }
  if (mod === "fail" && arg) return selepasTulis(laluanDariAcara({ filePath: arg }, akar), konfig);
  throw new Error("usage: kait.mjs <mula|selepas-tulis|tamat|fail <path>>");
}

if (process.argv[1] && resolve(process.argv[1]) === fail) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(`[kait] internal error: ${err.message}`);
    process.exit(1);
  }
}

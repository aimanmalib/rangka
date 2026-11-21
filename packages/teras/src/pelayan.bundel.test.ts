// Regression guard (task P11b-22). Bundlers (Next/Turbopack) rewrite `import.meta.url`, so a module reached from the
// barrels the apps import must not read it at load (see the comment in `db/sambung.ts`).
// This test was RED with the old `export { semaiTerasPenuh } from "./demo/semaiTeras"` in `pelayan.ts`
// (chain pelayan.ts -> demo/semaiTeras.ts) and is GREEN after the re-export moved to `demo/ujian/index.ts`.

import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const akar = dirname(fileURLToPath(import.meta.url));

function selesai(dari: string, spesifier: string): string | null {
  const asas = resolve(dirname(dari), spesifier);
  const calon = [asas, `${asas}.ts`, `${asas}.tsx`, resolve(asas, "index.ts")];
  return calon.find((f) => existsSync(f) && statSync(f).isFile()) ?? null;
}

function importRelatif(teks: string): string[] {
  const hasil: string[] = [];
  const re = /(?:import|export)\s[^"';]*?from\s*["'](\.{1,2}\/[^"']*)["']|import\s*["'](\.{1,2}\/[^"']*)["']/g;
  for (const m of teks.matchAll(re)) {
    const s = m[1] ?? m[2];
    if (s) hasil.push(s);
  }
  return hasil;
}

/** Removes `/* … *\/` and `//` comments (simple strip; a `//` inside a string such as `https://` is kept). */
function buangKomen(teks: string): string {
  return teks.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
}

function bacaImportMeta(teks: string): boolean {
  return buangKomen(teks).includes("import.meta.url");
}

/** Walks relative imports from `mula`; returns the chains (as relative paths) that end in a file with `import.meta.url`. */
function cariPelanggar(mula: string): string[] {
  const lawat = new Set<string>();
  const pelanggar: string[] = [];
  const jalan = (fail: string, rantai: string[]): void => {
    if (lawat.has(fail)) return;
    lawat.add(fail);
    if (/\.(test|property\.test)\.tsx?$/.test(fail)) return;
    const teks = readFileSync(fail, "utf8");
    const nama = relative(akar, fail);
    if (bacaImportMeta(teks)) pelanggar.push([...rantai, nama].join(" -> "));
    for (const s of importRelatif(teks)) {
      const sasaran = selesai(fail, s);
      if (sasaran) jalan(sasaran, [...rantai, nama]);
    }
  };
  jalan(mula, []);
  return pelanggar;
}

describe("bacaImportMeta", () => {
  it("ignores the phrase inside comments", () => {
    expect(bacaImportMeta("// uses import.meta.url here\nconst a = 1;")).toBe(false);
    expect(bacaImportMeta("/* import.meta.url\n   again */ const a = 1;")).toBe(false);
  });
  it("finds the phrase in code", () => {
    expect(bacaImportMeta("const d = fileURLToPath(import.meta.url); // note")).toBe(true);
  });
});

describe("barrels the apps import do not read import.meta.url at load", () => {
  for (const masuk of ["pelayan.ts", "index.ts"]) {
    it(`src/${masuk}`, () => {
      expect(cariPelanggar(resolve(akar, masuk))).toEqual([]);
    });
  }
});

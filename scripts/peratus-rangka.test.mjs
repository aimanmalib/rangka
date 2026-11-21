/**
 * peratus-rangka.test.mjs — tests of peratus-rangka.mjs (R10, X1 and X3).
 * The import walker runs on a small tree in a temp folder; the last tests run the real repo.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  APLIKASI,
  adalahUjian,
  binaPeratus,
  cabutSpesifier,
  failAkar,
  janaPeratus,
  kiraAplikasi,
  kiraBaris,
  kiraPeratus,
  LALUAN_KELUAR,
} from "./peratus-rangka.mjs";
import { akarRepo } from "./xray-bersama.mjs";
import { folderSementara, padamFolder, tulisPokok } from "./xray-ujian.mjs";

let akar;
beforeEach(() => {
  akar = folderSementara("peratus");
});
afterEach(() => {
  padamFolder(akar);
});

/** A small repo: one app "tempah" that reaches the skeleton by every kind of specifier. */
function pokokAsas() {
  return {
    "apps/tempah/src/app/page.tsx": [
      'import { A } from "@rangka/ui/kerangka";',
      'import s from "./p.module.css";',
      'import "../side";',
      'import { y } from "@/lib/x";',
      'import data from "../../data.json";',
      'import react from "react";',
      "",
      "export default 1;",
    ].join("\n"),
    "apps/tempah/data.json": "{}\n",
    "apps/tempah/src/app/p.module.css": ".a {\n  color: red;\n}\n\n",
    "apps/tempah/src/side.ts": "export const side = 1;\n",
    "apps/tempah/src/lib/x.ts": 'export { y } from "./dalam";\nimport "./kitar";\n',
    "apps/tempah/src/lib/dalam/index.ts": "export const y = 1;\n",
    "apps/tempah/src/lib/kitar.ts": 'import "./kitar2";\nexport const k = 1;\n',
    "apps/tempah/src/lib/kitar2.ts": 'import "./kitar";\nexport const k2 = 1;\n',
    // Test files are neither roots nor walked: their broken imports must not matter.
    "apps/tempah/src/lib/x.test.ts": 'import "./tidak-ada";\n',
    "apps/tempah/src/lib/x.property.test.ts": 'import "./tidak-ada";\n',
    "apps/tempah/src/ujian/fix.ts": 'import "./tidak-ada";\n',
    "apps/tempah/src/__tests__/a.ts": 'import "./tidak-ada";\n',
    "packages/ui/package.json": JSON.stringify({
      exports: { ".": "./src/index.ts", "./kerangka": "./src/kerangka/index.ts", "./gaya.css": "./gaya.css" },
    }),
    "packages/ui/src/kerangka/index.ts": [
      'export { B } from "../komponen/B";',
      'import "@rangka/ui/gaya.css";',
      'import "@rangka/teras";',
    ].join("\n"),
    "packages/ui/src/komponen/B.tsx": "export const B = 1;\n",
    "packages/ui/gaya.css": "a {\n}\n",
    "packages/ui/src/tidak-dicapai.ts": "export const x = 1;\n",
    "packages/teras/package.json": JSON.stringify({ exports: { ".": "./src/index.ts" } }),
    "packages/teras/src/index.ts": 'import fs from "node:fs";\nexport const t = 1;\n',
  };
}

describe("adalahUjian", () => {
  it("flags test files and files under ujian or __tests__", () => {
    expect(adalahUjian("apps/x/src/a.test.ts")).toBe(true);
    expect(adalahUjian("apps/x/src/a.property.test.tsx")).toBe(true);
    expect(adalahUjian("apps/x/src/ujian/penjana.ts")).toBe(true);
    expect(adalahUjian("apps/x/src/a/__tests__/b.ts")).toBe(true);
  });

  it("does not flag a file that is only named like a folder", () => {
    expect(adalahUjian("apps/x/src/db/ujian.ts")).toBe(false);
    expect(adalahUjian("apps/x/src/testing.ts")).toBe(false);
  });
});

describe("kiraBaris and kiraPeratus", () => {
  it("counts non-blank lines only", () => {
    expect(kiraBaris("a\n\n  \n\tb\r\n\r\nc")).toBe(3);
    expect(kiraBaris("")).toBe(0);
  });

  it("rounds like Math.round and never divides by zero", () => {
    expect(kiraPeratus(1, 2)).toBe(33);
    expect(kiraPeratus(2, 1)).toBe(67);
    expect(kiraPeratus(1, 1)).toBe(50);
    expect(kiraPeratus(1, 199)).toBe(1);
    expect(kiraPeratus(1, 200)).toBe(0);
    expect(kiraPeratus(5, 0)).toBe(100);
    expect(kiraPeratus(0, 5)).toBe(0);
    expect(kiraPeratus(0, 0)).toBe(0);
  });
});

describe("cabutSpesifier", () => {
  it("finds import and export-from, multi-line, type, side-effect and dynamic specifiers", () => {
    const teks = [
      'import a from "./a";',
      'import type { T } from "./tipe";',
      "import {",
      "  b,",
      "  c,",
      '} from "../b";',
      'export * from "./semua";',
      'export { d } from "./d";',
      'import "./kesan";',
      'const m = await import("./malas");',
      'export const x = "tidak dari";',
    ].join("\n");
    expect(cabutSpesifier(teks).sort()).toEqual(["../b", "./a", "./d", "./kesan", "./malas", "./semua", "./tipe"]);
  });

  it("ignores an import that only appears in a comment", () => {
    const teks = ['// import a from "./a";', "/*", ' * import b from "./b";', " */", "export const z = 1;"].join("\n");
    expect(cabutSpesifier(teks)).toEqual([]);
  });

  it("does not run an export statement into a later import", () => {
    const teks = ["export const a = 1;", "export function f() {}", 'import b from "./b";'].join("\n");
    expect(cabutSpesifier(teks)).toEqual(["./b"]);
  });
});

describe("failAkar", () => {
  it("lists non-test ts, tsx and css files under apps/<app>/src, sorted", () => {
    tulisPokok(akar, pokokAsas());
    tulisPokok(akar, { "apps/tempah/src/nota.md": "x", "apps/tempah/src/b.mjs": "x" });
    const senarai = failAkar(akar, "tempah").map((f) => f.slice(akar.length + 1));
    expect(senarai).toEqual([
      "apps/tempah/src/app/p.module.css",
      "apps/tempah/src/app/page.tsx",
      "apps/tempah/src/lib/dalam/index.ts",
      "apps/tempah/src/lib/kitar.ts",
      "apps/tempah/src/lib/kitar2.ts",
      "apps/tempah/src/lib/x.ts",
      "apps/tempah/src/side.ts",
    ]);
  });
});

describe("kiraAplikasi", () => {
  it("walks relative, index, alias, exports-map and css imports, ignores json and npm, survives a cycle", () => {
    tulisPokok(akar, pokokAsas());
    const hasil = kiraAplikasi(akar, "tempah");
    // app: page 7 + css 3 + side 1 + x 2 + dalam/index 1 + kitar 2 + kitar2 2
    expect(hasil.aplikasi).toEqual({ fail: 7, baris: 18 });
    // skeleton: kerangka/index 3 + B 1 + gaya.css 2 + teras index 2; tidak-dicapai.ts is never imported
    expect(hasil.rangka).toEqual({ fail: 4, baris: 8 });
    expect(hasil.peratusRangka).toBe(31);
  });

  it("follows a .js specifier to the .ts file", () => {
    tulisPokok(akar, { "apps/tempah/src/a.ts": 'import "./z.js";\n', "apps/tempah/src/z.ts": "export const z = 1;\n" });
    expect(kiraAplikasi(akar, "tempah").aplikasi).toEqual({ fail: 2, baris: 2 });
  });

  it("fails and names the importing file for an unresolvable relative import", () => {
    tulisPokok(akar, { "apps/tempah/src/a.ts": 'import "./tiada";\n' });
    expect(() => kiraAplikasi(akar, "tempah")).toThrow(/apps\/tempah\/src\/a\.ts.*\.\/tiada/);
  });

  it("fails for an @rangka package that does not exist or has no such exports key", () => {
    tulisPokok(akar, { "apps/tempah/src/a.ts": 'import "@rangka/hantu";\n' });
    expect(() => kiraAplikasi(akar, "tempah")).toThrow(/apps\/tempah\/src\/a\.ts.*@rangka\/hantu/);
    tulisPokok(akar, {
      "apps/tempah/src/a.ts": 'import "@rangka/ui/tiada";\n',
      "packages/ui/package.json": JSON.stringify({ exports: { ".": "./src/index.ts" } }),
    });
    expect(() => kiraAplikasi(akar, "tempah")).toThrow(/@rangka\/ui\/tiada.*no exports entry/);
  });

  it("fails when an exports entry points to a missing file", () => {
    tulisPokok(akar, {
      "apps/tempah/src/a.ts": 'import "@rangka/ui";\n',
      "packages/ui/package.json": JSON.stringify({ exports: { ".": "./src/hilang.ts" } }),
    });
    expect(() => kiraAplikasi(akar, "tempah")).toThrow(/missing file/);
  });

  it("fails when an import leaves packages/ and the app, or uses '@/' outside the app", () => {
    tulisPokok(akar, {
      "apps/tempah/src/a.ts": 'import "../../laman/src/b";\n',
      "apps/laman/src/b.ts": "export {};\n",
    });
    expect(() => kiraAplikasi(akar, "tempah")).toThrow(/outside packages\/ and apps\/tempah\//);
    tulisPokok(akar, {
      "apps/tempah/src/a.ts": 'import "@rangka/ui";\n',
      "packages/ui/package.json": JSON.stringify({ exports: { ".": "./src/index.ts" } }),
      "packages/ui/src/index.ts": 'import "@/x";\n',
    });
    expect(() => kiraAplikasi(akar, "tempah")).toThrow(/"@\/" is only valid inside apps\/tempah/);
  });

  it("fails when the app has no src folder", () => {
    expect(() => kiraAplikasi(akar, "tempah")).toThrow(/apps\/tempah\/src/);
  });
});

describe("binaPeratus", () => {
  it("builds one entry per app and the text is identical on a second run (X3)", () => {
    tulisPokok(akar, pokokAsas());
    tulisPokok(akar, { "apps/hadir/src/index.ts": "export const h = 1;\n" });
    const hasil = binaPeratus(akar);
    expect(Object.keys(hasil)).toEqual(["tempah", "hadir"]);
    expect(hasil.hadir).toEqual({ aplikasi: { fail: 1, baris: 1 }, rangka: { fail: 0, baris: 0 }, peratusRangka: 0 });
    expect(JSON.stringify(binaPeratus(akar))).toBe(JSON.stringify(hasil));
    expect(janaPeratus(akar)).toBe(janaPeratus(akar));
    expect(janaPeratus(akar).endsWith("}\n")).toBe(true);
  });
});

describe("the real repo", () => {
  it("has a committed peratus.json equal to a fresh run (X3)", () => {
    const repo = akarRepo();
    const sedia = readFileSync(join(repo, LALUAN_KELUAR), "utf8");
    expect(janaPeratus(repo), "run pnpm xray:jana").toBe(sedia);
  });

  it("states a percentage that follows from its own counts for every app, and the counts can be walked again (X1)", () => {
    const repo = akarRepo();
    const sedia = JSON.parse(readFileSync(join(repo, LALUAN_KELUAR), "utf8"));
    expect(Object.keys(sedia).sort()).toEqual([...APLIKASI].sort());
    for (const app of APLIKASI) {
      const { rangka, aplikasi, peratusRangka } = sedia[app];
      expect(peratusRangka).toBe(Math.round((100 * rangka.baris) / (rangka.baris + aplikasi.baris)));
      expect(peratusRangka).toBeGreaterThan(0);
      expect(peratusRangka).toBeLessThanOrEqual(100);
      expect(kiraAplikasi(repo, app), "run pnpm xray:jana").toEqual(sedia[app]);
    }
  });
});

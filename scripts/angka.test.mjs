/**
 * angka.test.mjs — tests of the repo-number script (P14).
 * Pure functions run on fixtures in a temp dir; one test runs the real script and checks only the shape,
 * because the repo's actual values change every session.
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import {
  cariFail,
  jadualMd,
  kiraAlatMcp,
  kiraHookEjen,
  kiraKeperluan,
  kiraKeputusan,
  kiraKredit,
  kiraKunciDaun,
  kiraSifat,
  kiraTugas,
  kumpulAngka,
} from "./angka.mjs";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");
const sementara = mkdtempSync(join(tmpdir(), "angka-"));

afterAll(() => {
  rmSync(sementara, { recursive: true, force: true });
});

/** Write a fixture file under the temp dir and return its path. */
function tulis(rel, teks) {
  const laluan = join(sementara, rel);
  mkdirSync(dirname(laluan), { recursive: true });
  writeFileSync(laluan, teks);
  return laluan;
}

describe("kiraHookEjen", () => {
  const ejen = (hooks) => JSON.stringify({ name: "x", hooks });

  it("counts every entry under every event", () => {
    expect(kiraHookEjen(ejen({ agentSpawn: [{ command: "a" }], postToolUse: [{}, {}], stop: [{}] }))).toBe(4);
  });
  it("counts 0 without hooks, with an empty hooks object, or with a non-list event", () => {
    expect(kiraHookEjen(JSON.stringify({ name: "x" }))).toBe(0);
    expect(kiraHookEjen(ejen({}))).toBe(0);
    expect(kiraHookEjen(ejen({ stop: "bash x.sh" }))).toBe(0);
    expect(kiraHookEjen(ejen(null))).toBe(0);
    expect(kiraHookEjen(ejen([{}]))).toBe(0);
  });
  it("throws on text that is not JSON", () => {
    expect(() => kiraHookEjen("{")).toThrow(/JSON/);
  });
  it("reads the file .kiro/agents/rangka.json in kumpulAngka, not the IDE hook files", () => {
    const r = join(sementara, "hook-ejen");
    const t = (rel, teks) => {
      const laluan = join(r, rel);
      mkdirSync(dirname(laluan), { recursive: true });
      writeFileSync(laluan, teks);
    };
    t("packages/aplikasi/src/xray/peratus.json", "{}");
    t(".kiro/hooks/a.json", "{}");
    t(".kiro/hooks/b.json", "{}");
    t(".kiro/agents/rangka.json", ejen({ agentSpawn: [{}], postToolUse: [{}], stop: [{}, {}] }));
    t(".kiro/agents/lain.json", ejen({ stop: [{}, {}, {}, {}, {}] }));
    const a = kumpulAngka(r).kiro;
    expect(a.hookEjen).toBe(4);
    expect(a.hooks).toBe(2);
    expect(a.ejen).toBe(2);
    // no agent file: 0, not an error
    const kosong = join(sementara, "tanpa-ejen");
    mkdirSync(join(kosong, "packages/aplikasi/src/xray"), { recursive: true });
    writeFileSync(join(kosong, "packages/aplikasi/src/xray/peratus.json"), "{}");
    expect(kumpulAngka(kosong).kiro.hookEjen).toBe(0);
  });
});

describe("kiraKredit", () => {
  it("sums the column, rounds to 2 decimals and lists empty or non-numeric cells", () => {
    const teks = [
      "tarikh\tpotongan\tkredit_dipakai\tbaki\tsumber\tnota",
      "2026-11-01\tA\t0.1\t1\ts\tn",
      "2026-11-02\tB\t0.2\t1\ts\tn",
      "2026-11-03\tC\t\t1\ts\tn",
      "2026-11-04\tD\tabc\t1\ts\tn",
      "",
      "2026-11-05\tE\t1.005\t1\ts\tn",
      "",
    ].join("\n");
    const hasil = kiraKredit(teks);
    expect(hasil.baris).toBe(5);
    expect(hasil.abaikan).toEqual([4, 5]);
    expect(hasil.jumlah).toBe(1.31);
  });

  it("fails when the column is missing", () => {
    expect(() => kiraKredit("a\tb\n1\t2\n")).toThrow(/kredit_dipakai/);
  });
});

describe("spec counters", () => {
  it("counts R headings but not other ## headings", () => {
    const teks = "# T\n## Introduction\ntext\n## R1 — A\n## R2 — B\n### R9 not a top heading\n## R3 -- C\n";
    expect(kiraKeperluan(teks)).toBe(3);
  });

  it("counts only top-level task checkboxes", () => {
    const teks = [
      "# Tasks",
      "- [x] 1. one",
      "  - [x] sub done",
      "  - [ ] sub open",
      "- [ ] 2. two",
      "    - [ ] deeper",
      "- [X] 3. three",
    ].join("\n");
    expect(kiraTugas(teks)).toEqual({ tugas: 3, tugasSiap: 2 });
  });

  it("counts distinct property ids inside the properties section only", () => {
    const teks = [
      "## Layout",
      "1. **P1** not a property, outside the section",
      "## Correctness properties",
      "Intro line.",
      "1. **P1** For all x. Validates R1.",
      "2. **P2** For all y. Validates R2 (P1 again).",
      "3. **P3** (phase P7) For all z.",
      "- **P4** a bullet form",
      "| P5 | a table row |",
      "1. **P1** repeated id counts once",
      "## Decisions",
      "1. **P9** outside the section",
    ].join("\n");
    expect(kiraSifat(teks)).toBe(5);
  });

  it("reads D-style ids written with a name after the id", () => {
    const teks = "## Correctness properties\n1. **D1 Isolation.** text\n2. **D10 Cap.** text\n";
    expect(kiraSifat(teks)).toBe(2);
  });

  it("falls back to the whole file when there is no properties heading", () => {
    const teks = "## X-ray\n- **Correctness properties** (tests):\n  - **X1** a\n  - **X2** b\n  - **X1** again\n";
    expect(kiraSifat(teks)).toBe(2);
  });
});

describe("kiraKunciDaun", () => {
  it("flattens nested messages to leaf keys", () => {
    expect(kiraKunciDaun({ a: "x", b: { c: "y", d: { e: "z", f: "w" } }, g: ["l1", "l2"] })).toBe(5);
  });
});

describe("kiraAlatMcp", () => {
  it("counts registerTool calls with a literal name and ignores comments", () => {
    const teks = [
      'server.registerTool(\n  "senarai_modul",\n  {},\n  () => 1,\n);',
      '// server.registerTool("lama", {}, () => 1);',
      ' * server.registerTool("dokumen", {}, () => 1);',
      'server.registerTool("kedua", {}, () => 2);',
      "server.registerTool(nama, {}, () => 3);",
    ].join("\n");
    expect(kiraAlatMcp([teks, "const x = 1;"])).toBe(2);
  });
});

describe("kiraKeputusan", () => {
  it("counts `## D<number>:` headings once each and ignores other lines", () => {
    const teks = [
      "# Decisions",
      "## D1: first",
      "text mentioning ## D9: not a heading",
      "### D2: deeper heading",
      "## D2: second",
      "## D2: repeated id",
      "## D10: tenth",
      "## Dx: not a number",
      "## D11 no colon",
    ].join("\n");
    expect(kiraKeputusan(teks)).toBe(3);
    expect(kiraKeputusan("")).toBe(0);
  });
});

describe("cariFail", () => {
  it("finds matching files and skips node_modules, .next and dist", () => {
    tulis("pokok/a/x.test.ts", "");
    tulis("pokok/a/x.property.test.ts", "");
    tulis("pokok/b/y.test.mjs", "");
    tulis("pokok/b/y.ts", "");
    tulis("pokok/node_modules/z.test.ts", "");
    tulis("pokok/.next/z.test.ts", "");
    tulis("pokok/dist/z.test.ts", "");
    expect(cariFail(join(sementara, "pokok"), /\.test\.(?:ts|tsx|mjs)$/)).toEqual([
      "a/x.property.test.ts",
      "a/x.test.ts",
      "b/y.test.mjs",
    ]);
  });
});

describe("kumpulAngka on a fixture repo", () => {
  it("combines the pieces from a small tree", () => {
    const r = join(sementara, "repo");
    const t = (rel, teks) => tulis(join("repo", rel), teks);
    t("apps/satu/package.json", "{}");
    t("apps/satu/mesej/ms.json", JSON.stringify({ a: "1", b: { c: "2" } }));
    t("apps/satu/mesej/en.json", JSON.stringify({ a: "1", b: { c: "2" } }));
    t("apps/satu/src/a.test.ts", "");
    t("apps/tanpa/readme.md", "");
    t("packages/p/mesej/ms.json", JSON.stringify({ x: "1" }));
    t("packages/p/mesej/en.json", JSON.stringify({ x: "1" }));
    t("packages/q/mesej/ms.json", JSON.stringify({ lone: "1" }));
    t("packages/p/src/b.property.test.ts", "");
    t("packages/mcp-rangka/src/pelayan.ts", 'server.registerTool("a", {}, () => 1);\n');
    t("scripts/c.test.mjs", "");
    t("e2e/one.py", "");
    t("e2e/notes.md", "");
    t("docs/02-DECISIONS.md", "# Decisions\n## D1: a\n## D2: b\nbody\n");
    t(".kiro/steering/s.md", "");
    t(".kiro/hooks/h.json", "{}");
    t(".kiro/agents/a.json", "{}");
    t("docs/kiro/sesi/p1.md", "");
    t("docs/kiro/sesi/p2.md", "");
    t("docs/kiro/kredit.tsv", "tarikh\tpotongan\tkredit_dipakai\n2026-11-01\tP\t2.5\n");
    t(".kiro/specs/s1/requirements.md", "## Introduction\n## R1 — a\n## R2 — b\n## R3 — c\n");
    t(".kiro/specs/s1/design.md", "## Correctness properties\n1. **P1** a\n2. **P2** b\n");
    t(".kiro/specs/s1/tasks.md", "- [x] 1. a\n  - [ ] sub\n- [ ] 2. b\n");
    t(".kiro/specs/s2/requirements.md", "## R1 — a\n");
    t("packages/aplikasi/src/xray/peratus.json", JSON.stringify({ app: { peratusRangka: 50 } }));

    const angka = kumpulAngka(r);
    expect(angka.aplikasi).toEqual(["satu"]);
    expect(angka.dokumen).toEqual({ keputusan: 2 });
    expect(angka.i18n).toEqual({ kunci: 3, pasangan: 2 });
    expect(angka.kiro).toEqual({
      ejen: 1,
      hookEjen: 0,
      hooks: 1,
      kredit: { abaikan: [], baris: 1, jumlah: 2.5 },
      mcpAlat: 1,
      sesiLog: 2,
      steering: 1,
    });
    expect(angka.spec).toEqual({
      s1: { keperluan: 3, sifat: 2, tugas: 2, tugasSiap: 1 },
      s2: { keperluan: 1, sifat: 0, tugas: 0, tugasSiap: 0 },
    });
    expect(angka.ujian).toEqual({ e2e: 1, fail: 3, sifat: 1 });
    expect(angka.peratusRangka).toEqual({ app: { peratusRangka: 50 } });
    expect(jadualMd(angka)).toContain("| `ujian.fail` | 3 |");
  });
});

describe("the real script", () => {
  const KUNCI_ATAS = ["aplikasi", "dokumen", "i18n", "kiro", "peratusRangka", "spec", "ujian"];

  function jalan(...args) {
    return spawnSync(process.execPath, [join(akar, "scripts", "angka.mjs"), ...args], {
      cwd: akar,
      encoding: "utf8",
    });
  }

  it("prints one JSON object of the expected shape", () => {
    const hasil = jalan();
    expect(hasil.stderr).toBe("");
    expect(hasil.status).toBe(0);
    const angka = JSON.parse(hasil.stdout);
    expect(Object.keys(angka)).toEqual(KUNCI_ATAS);
    expect(hasil.stdout).toBe(`${JSON.stringify(angka, null, 2)}\n`);

    const bulat = (n) => Number.isInteger(n) && n >= 0;
    expect(Array.isArray(angka.aplikasi)).toBe(true);
    expect(Object.keys(angka.kiro)).toEqual(["ejen", "hookEjen", "hooks", "kredit", "mcpAlat", "sesiLog", "steering"]);
    for (const k of ["ejen", "hookEjen", "hooks", "mcpAlat", "sesiLog", "steering"])
      expect(bulat(angka.kiro[k])).toBe(true);
    expect(Object.keys(angka.kiro.kredit)).toEqual(["abaikan", "baris", "jumlah"]);
    expect(bulat(angka.kiro.kredit.baris)).toBe(true);
    expect(Array.isArray(angka.kiro.kredit.abaikan)).toBe(true);
    expect(Number.isFinite(angka.kiro.kredit.jumlah) && angka.kiro.kredit.jumlah >= 0).toBe(true);
    expect(Object.keys(angka.i18n)).toEqual(["kunci", "pasangan"]);
    expect(Object.keys(angka.dokumen)).toEqual(["keputusan"]);
    expect(bulat(angka.dokumen.keputusan)).toBe(true);
    expect(bulat(angka.i18n.kunci) && bulat(angka.i18n.pasangan)).toBe(true);
    expect(Object.keys(angka.ujian)).toEqual(["e2e", "fail", "sifat"]);
    for (const k of ["e2e", "fail", "sifat"]) expect(bulat(angka.ujian[k])).toBe(true);
    expect(Object.keys(angka.spec).length).toBeGreaterThan(0);
    for (const s of Object.values(angka.spec)) {
      expect(Object.keys(s)).toEqual(["keperluan", "sifat", "tugas", "tugasSiap"]);
      for (const v of Object.values(s)) expect(bulat(v)).toBe(true);
    }
  });

  it("prints a Markdown table with --md", () => {
    const hasil = jalan("--md");
    expect(hasil.status).toBe(0);
    const baris = hasil.stdout.trim().split("\n");
    expect(baris[0]).toBe("| Number | Value | Source |");
    expect(baris[1]).toBe("|---|---|---|");
    expect(baris.length).toBeGreaterThan(10);
    expect(baris.slice(2).every((b) => /^\| `[^`]+` \| .+ \| `[^`]*` \|$/.test(b))).toBe(true);
  });
});

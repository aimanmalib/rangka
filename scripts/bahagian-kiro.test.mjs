/**
 * bahagian-kiro.test.mjs — tests of the Kiro/Claude Code share script (J3-2).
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
  adalahLaluanFail,
  adalahLaluanProduk,
  analisaLog,
  folderDi,
  jadualMd,
  kiraFailKini,
  kumpulBahagian,
  pisahBahagian,
  ringkasBaris,
  sebutanClaude,
} from "./bahagian-kiro.mjs";

const akar = join(dirname(fileURLToPath(import.meta.url)), "..");
const sementara = mkdtempSync(join(tmpdir(), "bahagian-kiro-"));

afterAll(() => {
  rmSync(sementara, { recursive: true, force: true });
});

/** Write a fixture file under the temp dir. */
function tulis(rel, teks = "") {
  const laluan = join(sementara, rel);
  mkdirSync(dirname(laluan), { recursive: true });
  writeFileSync(laluan, teks);
}

const teksBaris = (garis) => garis.map((g) => g.teks);

describe("pisahBahagian", () => {
  it("finds the Kiro bullet (both spellings) and stops at the next bullet, heading or blank line", () => {
    const a = pisahBahagian(
      ["- **Files written by Kiro:** `apps/a/1.ts`,", "  `apps/a/2.ts`", "- **Other:** `apps/a/no.ts`"].join("\n"),
    );
    expect(teksBaris(a.kiro)).toEqual(["- **Files written by Kiro:** `apps/a/1.ts`,", "  `apps/a/2.ts`"]);

    const b = pisahBahagian("- **File written by Kiro:** `apps/b/1.ts`\n\n  `apps/b/no.ts`\n");
    expect(teksBaris(b.kiro)).toEqual(["- **File written by Kiro:** `apps/b/1.ts`"]);

    const c = pisahBahagian("- **Files written by Kiro:** `apps/c/1.ts`\n## Next\n`apps/c/no.ts`");
    expect(teksBaris(c.kiro)).toEqual(["- **Files written by Kiro:** `apps/c/1.ts`"]);
  });

  it("finds the Kiro heading section up to the next ## heading", () => {
    const s = pisahBahagian(
      ["## Files written by Kiro (3)", "", "- `apps/a/1.ts`", "## Other", "- `apps/a/no.ts`"].join("\n"),
    );
    expect(teksBaris(s.kiro)).toEqual(["## Files written by Kiro (3)", "", "- `apps/a/1.ts`"]);
  });

  it("finds the Claude Code heading and bullet forms, in file order", () => {
    const s = pisahBahagian(
      [
        "- **Edited by Claude Code:** `packages/x/a.ts`",
        "- **Else:** nothing",
        "## Edited by Claude Code",
        "- `packages/x/b.ts`",
        "",
        "still the section",
        "## End",
      ].join("\n"),
    );
    expect(s.adaTajukClaude).toBe(true);
    expect(teksBaris(s.claude)).toEqual([
      "- **Edited by Claude Code:** `packages/x/a.ts`",
      "## Edited by Claude Code",
      "- `packages/x/b.ts`",
      "",
      "still the section",
    ]);
  });

  it("finds the hook section forms", () => {
    const s = pisahBahagian(
      [
        "## Hooks",
        "text one",
        "## Next",
        "- **What the hooks caught:** two",
        "- **Hook note:** three",
        "",
        "- **Kiro features used:** four",
      ].join("\n"),
    );
    expect(s.adaTajukHooks).toBe(true);
    expect(teksBaris(s.hook)).toEqual([
      "## Hooks",
      "text one",
      "- **What the hooks caught:** two",
      "- **Hook note:** three",
      "- **Kiro features used:** four",
    ]);
  });
});

describe("section labels with a parenthetical and heading variants", () => {
  it("accepts `Edited by Claude Code (orchestrator)` as a CLAUDE bullet", () => {
    const s = pisahBahagian("- **Edited by Claude Code (orchestrator):** `apps/a/x.ts`\n- **Else:** no");
    expect(teksBaris(s.claude)).toEqual(["- **Edited by Claude Code (orchestrator):** `apps/a/x.ts`"]);
  });

  it("accepts `Files written by Kiro (through Crew)` as a KIRO bullet", () => {
    const s = pisahBahagian("- **Files written by Kiro (through Crew):** `apps/a/x.ts`\n- **Else:** no");
    expect(teksBaris(s.kiro)).toEqual(["- **Files written by Kiro (through Crew):** `apps/a/x.ts`"]);
  });

  it("accepts `## Hook output (KAIT_LOG)` and `## Hook lines` as HOOK headings", () => {
    const a = analisaLog("h", "## Hook output (KAIT_LOG)\nall OK\n## Next\nx\n");
    expect(a.hookSebut).toBe(true);
    const b = pisahBahagian("## Hook lines (KAIT_LOG)\nline\n## End");
    expect(b.adaTajukHooks).toBe(true);
    expect(teksBaris(b.hook)).toEqual(["## Hook lines (KAIT_LOG)", "line"]);
  });

  it("does not treat similar labels as sections", () => {
    const s = pisahBahagian(
      ["- **Kiro's own report:** `apps/a/x.ts`", "- **Checks run by Claude Code:** `apps/a/y.ts`"].join("\n"),
    );
    expect(s.kiro).toEqual([]);
    expect(s.claude).toEqual([]);
    expect(s.hook).toEqual([]);
    expect(s.adaTajukClaude).toBe(false);
  });
});

describe("path classification", () => {
  it("tells FILE, SHORT and not-a-product-path apart", () => {
    expect(adalahLaluanProduk("apps/x/a.ts")).toBe(true);
    expect(adalahLaluanFail("apps/x/a.ts")).toBe(true);
    expect(adalahLaluanProduk("apps/x/")).toBe(true);
    expect(adalahLaluanFail("apps/x/")).toBe(false);
    expect(adalahLaluanProduk("apps/x/*.webp")).toBe(true);
    expect(adalahLaluanFail("apps/x/*.webp")).toBe(false);
    expect(adalahLaluanFail("apps/x/{a,b}.ts")).toBe(false);
    expect(adalahLaluanProduk("o/[slug]/{A,B}.tsx")).toBe(false);
    expect(adalahLaluanProduk("apps/x/a b.ts")).toBe(false);
    expect(adalahLaluanFail(".kiro/specs/s/design.md")).toBe(true);
    expect(adalahLaluanFail("powers/rangka/plugin.json")).toBe(true);
  });
});

describe("folders written without a trailing slash", () => {
  const r = join(sementara, "folder");
  tulis("folder/apps/x/a.ts");
  mkdirSync(join(sementara, "folder/docs/kiro/sesi"), { recursive: true });
  writeFileSync(
    join(sementara, "folder/docs/kiro/sesi/k.md"),
    "- **Files written by Kiro:** `apps/x`, `apps/x/a.ts`, `apps/x/hilang.ts`\n" +
      "- **Edited by Claude Code:** `apps/x`, `apps/x/a.ts`, `apps/x/hilang.ts`\n",
  );

  it("classifies an existing directory as short, a file and a missing path as file", () => {
    const folder = folderDi(r);
    expect(adalahLaluanFail("apps/x", folder)).toBe(false);
    expect(adalahLaluanFail("apps/x/a.ts", folder)).toBe(true);
    expect(adalahLaluanFail("apps/x/hilang.ts", folder)).toBe(true);
    const bentuk = sebutanClaude([{ no: 1, teks: "`apps/x` `apps/x/a.ts` `apps/x/hilang.ts`" }], "k", folder).map(
      (s) => [s.laluan, s.bentuk],
    );
    expect(bentuk).toEqual([
      ["apps/x", "pendek"],
      ["apps/x/a.ts", "fail"],
      ["apps/x/hilang.ts", "fail"],
    ]);
  });

  it("makes failDinamai and failBerbeza follow", () => {
    const angka = kumpulBahagian(r);
    expect(angka.kiro.failDinamai).toBe(2);
    expect(angka.kiro.failDinamaiMasihAda).toBe(1);
    expect(angka.kiro.logBentukPendek).toBe(1);
    expect(angka.claude.failBerbeza).toBe(2);
  });
});

describe("sebutanClaude", () => {
  it("removes duplicates within a log and keeps them across logs", () => {
    const garis = [
      { no: 1, teks: "- `packages/x/a.ts` and `apps/x/` and `packages/x/a.ts`" },
      { no: 2, teks: "- again `packages/x/a.ts`" },
    ];
    const a = sebutanClaude(garis, "log1");
    expect(a.map((s) => [s.laluan, s.bentuk])).toEqual([
      ["packages/x/a.ts", "fail"],
      ["apps/x/", "pendek"],
    ]);
    const b = sebutanClaude(garis, "log2");
    expect(a.length + b.length).toBe(4);

    const dir = join(sementara, "silang");
    mkdirSync(join(dir, "docs/kiro/sesi"), { recursive: true });
    writeFileSync(join(dir, "docs/kiro/sesi/a.md"), "## Edited by Claude Code\n- `apps/x/a.ts`\n");
    writeFileSync(join(dir, "docs/kiro/sesi/b.md"), "## Edited by Claude Code\n- `apps/x/a.ts`\n");
    const angka = kumpulBahagian(dir);
    expect(angka.claude.sebutan.length).toBe(2);
    expect(angka.claude.failBerbeza).toBe(1);
    expect(angka.claude.logBahagian).toBe(2);
  });

  it("trims the line, removes the leading dash and cuts at 160 characters", () => {
    expect(ringkasBaris("  - `apps/x/a.ts` fixed  ")).toBe("`apps/x/a.ts` fixed");
    const pendek = "x".repeat(160);
    expect(ringkasBaris(pendek)).toBe(pendek);
    const panjang = ringkasBaris(`- ${"y".repeat(200)}`);
    expect(panjang.length).toBe(160);
    expect(panjang.endsWith("…")).toBe(true);
  });
});

describe("hook rules", () => {
  it("counts a plain postToolUse mention but not as a failure", () => {
    const a = analisaLog("a", "- **Hook note:** the postToolUse hook ran no tests\n");
    expect(a.hookSebut).toBe(true);
    expect(a.hookGagal).toBe(false);
  });

  it("flags a failing check", () => {
    const a = analisaLog("b", "- **What the hooks caught:** postToolUse: vitest apps/laman: problems\n");
    expect(a.hookSebut).toBe(true);
    expect(a.hookGagal).toBe(true);
    const c = analisaLog("c", "## Hooks\nthe check was RED once\n");
    expect(c.hookSebut).toBe(true);
    expect(c.hookGagal).toBe(true);
    expect(analisaLog("d", "## Prompt\nsome failing thing\n").hookGagal).toBe(false);
  });
});

describe("kumpulBahagian on a fixture repo", () => {
  it("counts files that still exist, and failKini skips node_modules", () => {
    const r = join(sementara, "repo");
    const t = (rel, teks) => tulis(join("repo", rel), teks);
    t("apps/a/src/one.ts");
    t("apps/a/node_modules/dep/index.js");
    t("packages/p/two.ts");
    t("packages/p/dist/out.js");
    t("powers/w/plugin.json");
    t(".kiro/specs/s/design.md");
    t("docs/kiro/sesi/s1.md", "- **Files written by Kiro:** `apps/a/src/one.ts`, `apps/a/src/gone.ts`, `Kepala`\n");
    t("docs/kiro/sesi/s2.md", "- **Files written by Kiro:** `apps/a/src/one.ts`, `packages/p/`\n");
    t("docs/kiro/sesi/s3.md", "- **Files written by Kiro:** `packages/p/two.ts`\n");
    t("docs/kiro/sesi/note.txt", "ignored");
    t("docs/kiro/sesi/sub/deep.md", "ignored");

    expect(kiraFailKini(r)).toBe(4);
    const angka = kumpulBahagian(r);
    expect(angka.sesi.log).toBe(3);
    expect(angka.produk.failKini).toBe(4);
    expect(angka.kiro).toEqual({ failDinamai: 3, failDinamaiMasihAda: 2, logBentukPendek: 2 });
    expect(angka.hook).toEqual({ logGagal: [], logPostToolUse: 0 });
  });
});

describe("jadualMd", () => {
  it("escapes | in a line and lists the failing sessions", () => {
    const angka = {
      claude: {
        failBerbeza: 1,
        logBahagian: 1,
        sebutan: [{ baris: "a | b `packages/x/a.ts`", bentuk: "fail", laluan: "packages/x/a.ts", log: "L1" }],
      },
      hook: { logGagal: ["L1", "L2"], logPostToolUse: 3 },
      kiro: { failDinamai: 2, failDinamaiMasihAda: 1, logBentukPendek: 1 },
      produk: { failKini: 9 },
      sesi: { log: 4 },
    };
    const md = jadualMd(angka);
    expect(md.startsWith("| Measure | Value | Rule |\n|---|---|---|\n")).toBe(true);
    expect(md).toContain("| L1 | `packages/x/a.ts` | fail | a \\| b `packages/x/a.ts` |");
    expect(md).toContain('#### Paths Claude Code named in its "Edited by Claude Code" sections');
    expect(md).toContain("#### Sessions where the postToolUse hook reported a failing check\n\nL1, L2\n");
    expect(md).toContain("| `claude.sebutan` | 1 |");
  });
});

describe("the real script", () => {
  function jalan(...args) {
    return spawnSync(process.execPath, [join(akar, "scripts", "bahagian-kiro.mjs"), ...args], {
      cwd: akar,
      encoding: "utf8",
    });
  }
  const bulat = (n) => Number.isInteger(n) && n >= 0;

  it("prints one JSON object of the expected shape", () => {
    const hasil = jalan();
    expect(hasil.stderr).toBe("");
    expect(hasil.status).toBe(0);
    const angka = JSON.parse(hasil.stdout);
    expect(hasil.stdout).toBe(`${JSON.stringify(angka, null, 2)}\n`);
    expect(Object.keys(angka)).toEqual(["claude", "hook", "kiro", "produk", "sesi"]);
    expect(Object.keys(angka.claude)).toEqual(["failBerbeza", "logBahagian", "sebutan"]);
    expect(bulat(angka.claude.failBerbeza) && bulat(angka.claude.logBahagian)).toBe(true);
    expect(Array.isArray(angka.claude.sebutan)).toBe(true);
    for (const s of angka.claude.sebutan) {
      expect(Object.keys(s)).toEqual(["baris", "bentuk", "laluan", "log"]);
      expect(["fail", "pendek"]).toContain(s.bentuk);
      expect(typeof s.baris === "string" && typeof s.laluan === "string" && typeof s.log === "string").toBe(true);
    }
    expect(Object.keys(angka.hook)).toEqual(["logGagal", "logPostToolUse"]);
    expect(Array.isArray(angka.hook.logGagal)).toBe(true);
    expect(bulat(angka.hook.logPostToolUse)).toBe(true);
    expect(Object.keys(angka.kiro)).toEqual(["failDinamai", "failDinamaiMasihAda", "logBentukPendek"]);
    for (const v of Object.values(angka.kiro)) expect(bulat(v)).toBe(true);
    expect(bulat(angka.produk.failKini)).toBe(true);
    expect(bulat(angka.sesi.log)).toBe(true);
  });

  it("prints Markdown with --md", () => {
    const hasil = jalan("--md");
    expect(hasil.status).toBe(0);
    expect(hasil.stdout.startsWith("| Measure | Value | Rule |\n|---|---|---|\n")).toBe(true);
    expect(hasil.stdout).toContain("#### Sessions where the postToolUse hook reported a failing check");
  });
});

describe("hook rules widened (J3-5)", () => {
  const lihat = (teks) => {
    const a = analisaLog("x", teks, () => false);
    return { gagal: a.hookGagal, sebut: a.hookSebut };
  };

  it("a: the label `Hook output` starts a HOOK section", () => {
    const t = "- **Hook output (`KAIT_LOG`, 14 lines):** [kait] 89 Test timed out\n";
    expect(pisahBahagian(t).hook).toHaveLength(1);
    expect(lihat(t)).toEqual({ gagal: true, sebut: true });
  });

  it("b: the Malay word `masalah` is a failure word", () => {
    const t = "- **Hook output:** [kait] semak-i18n: 6 pasangan, 2 masalah ditemui\n";
    expect(lihat(t)).toEqual({ gagal: true, sebut: true });
  });

  it("c: plain `- Hook note:` and `- Hook log:` bullets run to the next `- ` line, heading or blank line", () => {
    const a = pisahBahagian(
      ['- Hook note: 4 runs reported "problems"', "  more text", "- Other: no.ts", "", "after"].join("\n"),
    );
    expect(teksBaris(a.hook)).toEqual(['- Hook note: 4 runs reported "problems"', "  more text"]);
    const b = pisahBahagian("- Hook log: one run reported 1 failed | 21 passed\n## Next\nx");
    expect(teksBaris(b.hook)).toEqual(["- Hook log: one run reported 1 failed | 21 passed"]);
    expect(lihat("- Hook log: one run reported 1 failed | 21 passed\n")).toEqual({ gagal: true, sebut: false });
    expect(lihat('- Hook note: 4 runs reported "problems"\n')).toEqual({ gagal: true, sebut: false });
  });

  it("d: `agent hooks` in the HOOK section counts as mentioning the hook", () => {
    const t =
      '- **Kiro features used:** custom agent rangka, agent hooks (385 hook lines: 13 OK, 11 "problems" fixed)\n';
    expect(lihat(t)).toEqual({ gagal: true, sebut: true });
  });

  it("e: the label `Hooks — honest status` starts a HOOK section", () => {
    const t = "- **Hooks — honest status:** the [kait] lines showed a failed test\n";
    expect(pisahBahagian(t).hook).toHaveLength(1);
    expect(lihat(t)).toEqual({ gagal: true, sebut: true });
  });

  it("f: a count of zero is not a failure", () => {
    for (const nol of ['0 "problems"', "0 problems", "0 masalah", "0 failed", '0 "failed"']) {
      const t = `- **Kiro features used:** agent hooks (8 hook lines: 8 OK, ${nol})\n`;
      expect(lihat(t)).toEqual({ gagal: false, sebut: true });
    }
    expect(lihat('- **Kiro features used:** agent hooks (10 "problems")\n').gagal).toBe(true);
  });
});

describe("inline hook sentences (J3-6)", () => {
  it("a: a Result paragraph with `Hook log:` and the word timed out is a hook failure", () => {
    const t =
      "- **Kiro features used:** `postToolUse` ran.\n\n## Result\nKiro flagged it. Hook log: 224 lines. Two runs of the property file timed out at 5 s.\n";
    const a = analisaLog("a", t);
    expect(a.hookSebut).toBe(true);
    expect(a.hookGagal).toBe(true);
  });

  it("b: the text before `Hook log:` is not hook text; the continuation line is", () => {
    const t =
      "- **Checks run by the orchestrator:** first run failed with x (y is not exported)\n  → fixed by Kiro. Hook log: typecheck OK; `postToolUse` vitest runs at host\n  load 30–40 had timeouts in unrelated tests\n\n- next\n";
    const b = pisahBahagian(t);
    expect(b.hook.map((g) => g.no)).toEqual([2, 3]);
    expect(b.hook[0].teks.startsWith("Hook log:")).toBe(true);
    expect(b.hook.map((g) => g.teks).join("\n")).not.toContain("failed");
    const a = analisaLog("b", t);
    expect(a.hookSebut).toBe(true);
    expect(a.hookGagal).toBe(true);
  });

  it("b2: failure words before the label are ignored", () => {
    const a = analisaLog("b2", "first run failed here. Hook log: `postToolUse` OK.\n");
    expect(a.hookSebut).toBe(true);
    expect(a.hookGagal).toBe(false);
  });

  it("c: an inline `Hook log: 3 lines, OK.` is a mention with no failure", () => {
    const a = analisaLog("c", "Layout capped at 18ch. Hook log: 3 lines, [kait] OK.\n");
    expect(a.hookSebut).toBe(true);
    expect(a.hookGagal).toBe(false);
  });

  it("d: timeout / timeouts / TIMEOUTS count as failure; 0 timeouts does not", () => {
    for (const w of ["hit the 5 s timeout under load", "reported DB-test TIMEOUTS", "known 5000 ms timeouts"]) {
      expect(analisaLog("d", `- **Hook note:** \`postToolUse\` ${w}.\n`).hookGagal).toBe(true);
    }
    expect(analisaLog("d0", "- **Hook note:** `postToolUse` 0 timeouts.\n").hookGagal).toBe(false);
  });

  it("e: a code span naming the label does not start a section", () => {
    const t = "Use plain `- Hook note:` / `- Hook log:` bullets, see `Hook log:` too; it failed.\n";
    expect(pisahBahagian(t).hook).toEqual([]);
    expect(analisaLog("e", t).hookSebut).toBe(false);
  });
});

/**
 * asal-usul.test.mjs — tests of asal-usul.mjs and the shared xray-bersama.mjs (R10, X2 and X3).
 * Pure functions run on small trees written to a temp folder; the last tests run the real repo.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  bacaKreditTsv,
  banding,
  binaAsalUsul,
  idSesi,
  janaAsalUsul,
  kreditDaripadaLog,
  LALUAN_KAWASAN,
  LALUAN_KELUAR,
  mengandungiToken,
  potongSebelumPrompt,
  urutanId,
} from "./asal-usul.mjs";
import { akarRepo, jalankanAlat, siri } from "./xray-bersama.mjs";
import { folderSementara, padamFolder, tulisPokok } from "./xray-ujian.mjs";

const wilayah = (lebihan = {}) => ({
  kunci: "bar",
  fail: ["packages/ui/Bar.tsx"],
  cari: ["BarRangka"],
  spec: "rangka-teras R7",
  ...lebihan,
});

let akar;
beforeEach(() => {
  akar = folderSementara("asal-usul");
});
afterEach(() => {
  padamFolder(akar);
  vi.restoreAllMocks();
});

function sediakan(kawasan, log, tsv) {
  const pokok = { [LALUAN_KAWASAN]: JSON.stringify(kawasan), "packages/ui/Bar.tsx": "x\n" };
  for (const [nama, teks] of Object.entries(log)) pokok[`docs/kiro/sesi/${nama}`] = teks;
  if (tsv !== undefined) pokok["docs/kiro/kredit.tsv"] = tsv;
  tulisPokok(akar, pokok);
}

describe("idSesi", () => {
  it("cuts at the first dash followed by a lowercase letter", () => {
    expect(idSesi("P4b-1-kerangka-ui.md")).toBe("P4b-1");
    expect(idSesi("P3-10-baiki-ralat-waktu.md")).toBe("P3-10");
    expect(idSesi("P11b-3-demo-tetapan-data.md")).toBe("P11b-3");
    expect(idSesi("P3c-1-locale-headers.md")).toBe("P3c-1");
    expect(idSesi("P12.md")).toBe("P12");
  });
});

describe("order of ids", () => {
  const ids = ["P4b-10", "P4", "P4b-2", "P3c", "P3", "P3b", "P4b-1"];
  const susun = (senarai) =>
    senarai
      .map((id) => ({ id, log: `docs/kiro/sesi/${id}-x.md` }))
      .sort(banding)
      .map((e) => e.id);

  it("puts P3 < P3b < P3c < P4 < P4b-1 < P4b-2 < P4b-10", () => {
    expect(susun(ids)).toEqual(["P3", "P3b", "P3c", "P4", "P4b-1", "P4b-2", "P4b-10"]);
  });

  it("orders phase numbers numerically and sessions of one phase by number", () => {
    expect(susun(["P12-1", "P9-10", "P9-2", "P11b-1", "P11-1"])).toEqual(["P9-2", "P9-10", "P11-1", "P11b-1", "P12-1"]);
  });

  it("breaks a tie on the file name and puts ids of another shape last", () => {
    const a = { id: "P3-10", log: "docs/kiro/sesi/P3-10-baiki-masuk.md" };
    const b = { id: "P3-10", log: "docs/kiro/sesi/P3-10-baiki-ralat.md" };
    const luar = { id: "nota", log: "docs/kiro/sesi/nota.md" };
    expect([luar, b, a].sort(banding)).toEqual([a, b, luar]);
    expect(urutanId("nota")).toBeNull();
  });
});

describe("potongSebelumPrompt", () => {
  it("drops everything from the Prompt heading on", () => {
    expect(potongSebelumPrompt("atas\n## Prompt\n\nbawah")).toBe("atas\n");
    expect(potongSebelumPrompt("atas\n## Prompts\nbawah")).toBe("atas\n");
  });

  it("keeps a text without the heading, and ignores a heading that is only mentioned", () => {
    expect(potongSebelumPrompt("tiada")).toBe("tiada");
    expect(potongSebelumPrompt("lihat ## Prompt di bawah")).toBe("lihat ## Prompt di bawah");
  });
});

describe("kreditDaripadaLog", () => {
  it.each([
    ["- **Credits:** **0.95** (`/usage` kiroween-26: 1.00 → 1.95 of 4000).", 0.95],
    ["Credits: 1.40", 1.4],
    ["- Alat: kiro-cli `auto` · kredit 6.65 (38.41 → 45.06); sesi tamat", 6.65],
    ["- Kredit (`/usage` sebelum/selepas): 3.53 (16.45 → 19.98)", 3.53],
    ["- **Credits:** see P5b-1: **4.76** for P5b-1 + P5b-2", 4.76],
    ["- **Credits:** P9-55 **6.18** (1077.81 → 1083.99), P9-56 **2.53**", 6.18],
    ["- **Credits:** **0.00** (nothing)", 0],
    ["- tool (bonus credits `kiroween-26`)\n- **Credits:** **2.32**", 2.32],
  ])("reads %j", (teks, jangka) => {
    expect(kreditDaripadaLog(teks)).toBe(jangka);
  });

  it("returns null when no number follows a label", () => {
    expect(kreditDaripadaLog("no figures here")).toBeNull();
    expect(kreditDaripadaLog("- tool (bonus credits `kiroween-26`), KAIT_LOG set")).toBeNull();
    expect(kreditDaripadaLog("Credits: unknown")).toBeNull();
    expect(kreditDaripadaLog("kredit_dipakai 5.5")).toBeNull();
  });
});

describe("bacaKreditTsv", () => {
  const tsv = "tarikh\tpotongan\tkredit_dipakai\tbaki\n2026-11-01\tP1\t16.45\t33\n2026-11-02\tP2\t0\t1\n";

  it("maps potongan to kredit_dipakai by header name", () => {
    expect([...bacaKreditTsv(tsv)]).toEqual([
      ["P1", 16.45],
      ["P2", 0],
    ]);
  });

  it("gives null to an id on two rows, to an empty cell and nothing for a file without the columns", () => {
    const peta = bacaKreditTsv(`${tsv}2026-11-03\tP1\t2\t0\n2026-11-04\tP3\t\t0\n`);
    expect(peta.get("P1")).toBeNull();
    expect(peta.get("P3")).toBeNull();
    expect(bacaKreditTsv("a\tb\n1\t2\n").size).toBe(0);
    expect(bacaKreditTsv("").size).toBe(0);
  });
});

describe("mengandungiToken", () => {
  it("matches whole words only, with the same case", () => {
    expect(mengandungiToken("see `NavRangka` here", "NavRangka")).toBe(true);
    expect(mengandungiToken("kerangka/{BarRangka,NavRangka}.tsx", "NavRangka")).toBe(true);
    expect(mengandungiToken("kerangka/{BarRangka,NavRangka}.tsx", "BarRangka")).toBe(true);
    expect(mengandungiToken("NavRangkaApp", "NavRangka")).toBe(false);
    expect(mengandungiToken("MyNavRangka", "NavRangka")).toBe(false);
    expect(mengandungiToken("Nav_Rangka NavRangka_x", "NavRangka")).toBe(false);
    expect(mengandungiToken("navrangka", "NavRangka")).toBe(false);
  });

  it("treats regex characters in a token as plain text", () => {
    expect(mengandungiToken("a.b", "a.b")).toBe(true);
    expect(mengandungiToken("axb", "a.b")).toBe(false);
  });
});

describe("binaAsalUsul", () => {
  it("finds sessions, orders them, cuts the prompt, falls back to kredit.tsv and sums to two decimals", () => {
    sediakan(
      [wilayah()],
      {
        "P4b-10-lewat.md": "- **Credits:** **0.2**\nuses BarRangka\n",
        "P4b-2-awal.md": "Credits: 0.1\n`kerangka/{BarRangka,NavRangka}.tsx`\n## Prompt\nbukan kod\n",
        "P4b-2-dua.md": "also BarRangka, no credits line\n",
        "P3-1-prompt.md": "nothing here\n## Prompt\nBarRangka in the prompt only\n",
        "P9-1-panjang.md": "BarRangkaX is a different name\n",
      },
      "tarikh\tpotongan\tkredit_dipakai\n2026-11-01\tP4b-2\t7\n2026-11-01\tP3-1\t9\n",
    );
    const { kawasan } = binaAsalUsul(akar);
    const bar = kawasan.bar;
    expect(bar.sesi.map((s) => s.log)).toEqual([
      "docs/kiro/sesi/P4b-2-awal.md",
      "docs/kiro/sesi/P4b-2-dua.md",
      "docs/kiro/sesi/P4b-10-lewat.md",
    ]);
    expect(bar.sesi.map((s) => s.kredit)).toEqual([0.1, 7, 0.2]);
    expect(bar.pertama).toEqual({ id: "P4b-2", log: "docs/kiro/sesi/P4b-2-awal.md", kredit: 0.1 });
    expect(bar.spec).toBe("rangka-teras R7");
    expect(bar.fail).toEqual(["packages/ui/Bar.tsx"]);
  });

  it("keeps a missing credit as null, never guesses, and writes no total", () => {
    sediakan([wilayah()], { "P5-1-a.md": "BarRangka\n", "P5-2-b.md": "BarRangka\nCredits: 1.25\n" });
    const bar = binaAsalUsul(akar).kawasan.bar;
    expect(bar.sesi.map((s) => s.kredit)).toEqual([null, 1.25]);
    expect(bar.pertama.kredit).toBeNull();
    expect(Object.keys(bar)).not.toContain("jumlahKredit");
  });

  it("matches any of several tokens and keeps two files of one id", () => {
    sediakan([wilayah({ cari: ["NavRangka", "NavRangkaApp"] })], {
      "P3-10-baiki-a.md": "NavRangkaApp\n",
      "P3-10-baiki-b.md": "NavRangka\n",
    });
    const { sesi } = binaAsalUsul(akar).kawasan.bar;
    expect(sesi.map((s) => s.id)).toEqual(["P3-10", "P3-10"]);
    expect(sesi.map((s) => s.log)).toEqual(["docs/kiro/sesi/P3-10-baiki-a.md", "docs/kiro/sesi/P3-10-baiki-b.md"]);
  });

  it("fails and names the region when a file is missing", () => {
    sediakan([wilayah({ kunci: "hilang", fail: ["packages/ui/Tiada.tsx"] })], { "P1-1-a.md": "BarRangka\n" });
    expect(() => binaAsalUsul(akar)).toThrow(/region "hilang".*packages\/ui\/Tiada\.tsx/);
  });

  it("fails and names the region when no log matches", () => {
    sediakan([wilayah({ kunci: "sunyi" })], { "P1-1-a.md": "nothing relevant\n## Prompt\nBarRangka\n" });
    expect(() => binaAsalUsul(akar)).toThrow(/region "sunyi".*BarRangka/);
  });

  it("rejects a bad config: duplicate key, empty token list, missing spec, empty array", () => {
    const log = { "P1-1-a.md": "BarRangka\n" };
    sediakan([wilayah(), wilayah()], log);
    expect(() => binaAsalUsul(akar)).toThrow(/twice/);
    sediakan([wilayah({ cari: [] })], log);
    expect(() => binaAsalUsul(akar)).toThrow(/"cari"/);
    sediakan([wilayah({ spec: "" })], log);
    expect(() => binaAsalUsul(akar)).toThrow(/spec/);
    sediakan([], log);
    expect(() => binaAsalUsul(akar)).toThrow(/non-empty array/);
  });

  it("writes the same bytes twice, with sorted keys, a final newline and no timestamps", () => {
    sediakan([wilayah()], { "P1-1-a.md": "BarRangka\nCredits: 1.5\n" });
    const pertama = janaAsalUsul(akar);
    expect(janaAsalUsul(akar)).toBe(pertama);
    expect(pertama.endsWith("}\n")).toBe(true);
    expect(pertama.indexOf('"fail"')).toBeLessThan(pertama.indexOf('"pertama"'));
    expect(pertama.indexOf('"sesi"')).toBeLessThan(pertama.indexOf('"spec"'));
    expect(pertama).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
  });
});

describe("xray-bersama", () => {
  it("siri sorts keys at every depth and keeps array order", () => {
    expect(siri({ b: 1, a: { d: [3, 1], c: null } })).toBe(
      '{\n  "a": {\n    "c": null,\n    "d": [\n      3,\n      1\n    ]\n  },\n  "b": 1\n}\n',
    );
  });

  it("jalankanAlat writes, then --semak passes, then fails with the hint once the file differs", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const salah = vi.spyOn(console, "error").mockImplementation(() => {});
    const pilihan = { nama: "ujian", akar, laluanKeluar: "keluar/hasil.json", jana: () => siri({ a: 1 }) };
    expect(jalankanAlat({ ...pilihan, semak: true })).toBe(1);
    expect(salah).toHaveBeenLastCalledWith(expect.stringContaining("run pnpm xray:jana"));
    expect(jalankanAlat({ ...pilihan, semak: false })).toBe(0);
    expect(jalankanAlat({ ...pilihan, semak: true })).toBe(0);
    expect(jalankanAlat({ ...pilihan, jana: () => siri({ a: 2 }), semak: true })).toBe(1);
    expect(salah).toHaveBeenLastCalledWith(expect.stringContaining("run pnpm xray:jana"));
  });

  it("jalankanAlat reports a generator error without writing", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const salah = vi.spyOn(console, "error").mockImplementation(() => {});
    const jana = () => {
      throw new Error('region "x": boom');
    };
    expect(jalankanAlat({ nama: "ujian", akar, laluanKeluar: "keluar/hasil.json", jana, semak: false })).toBe(1);
    expect(salah).toHaveBeenLastCalledWith('ujian: region "x": boom');
    expect(existsSync(join(akar, "keluar/hasil.json"))).toBe(false);
  });
});

describe("the real repo", () => {
  it("has a committed asal-usul.json equal to a fresh run (X3, X2)", () => {
    const repo = akarRepo();
    const sedia = readFileSync(join(repo, LALUAN_KELUAR), "utf8");
    expect(janaAsalUsul(repo), "run pnpm xray:jana").toBe(sedia);
  });
});

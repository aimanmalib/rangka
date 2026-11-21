import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Laman tidak memulakan demo: tiada rujukan ke laluan mula dalam apps/laman/src.
// Laman never starts a demo: no reference to the start route anywhere in apps/laman/src.
const akarSumber = fileURLToPath(new URL("../", import.meta.url));
const failKawalan = fileURLToPath(import.meta.url);

function rujukMula(teks: string): boolean {
  return teks.includes("/api/demo/mula") || teks.includes("demo/mula");
}

function senaraiFail(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((e) => {
    const laluan = `${folder}${folder.endsWith("/") ? "" : "/"}${e.name}`;
    return e.isDirectory() ? senaraiFail(laluan) : [laluan];
  });
}

describe("laman does not start a demo", () => {
  it("the matcher flags the start route", () => {
    expect(rujukMula('fetch("/api/demo/mula", { method: "POST" })')).toBe(true);
    expect(rujukMula("https://x.test/en/masuk?demo=1")).toBe(false);
  });

  it("no file under apps/laman/src mentions demo/mula", () => {
    const fail = senaraiFail(akarSumber).filter((f) => f !== failKawalan);
    expect(fail.length).toBeGreaterThan(0);
    const salah = fail.filter((f) => rujukMula(readFileSync(f, "utf8")));
    expect(salah).toEqual([]);
  });
});

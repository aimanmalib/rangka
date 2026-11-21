// Guard between the generated region list and the components: every data-rangka value in the code is a key of kawasan.json,
// every key is used at least once, and each key has a name in both message files. Also checks the X-ray CSS against the REKA bans.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import en from "@rangka/teras/mesej/en.json" with { type: "json" };
import ms from "@rangka/teras/mesej/ms.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { kunciKawasan } from "./jenis";

const akarRepo = fileURLToPath(new URL("../../../../", import.meta.url));

function senaraiFail(dir: string): string[] {
  const hasil: string[] = [];
  for (const nama of readdirSync(dir)) {
    if (nama === "node_modules" || nama === ".next") continue;
    const laluan = join(dir, nama);
    if (statSync(laluan).isDirectory()) hasil.push(...senaraiFail(laluan));
    else if (/\.(ts|tsx)$/.test(nama) && !/\.test\./.test(nama)) hasil.push(laluan);
  }
  return hasil;
}

function punca(induk: string): string[] {
  return readdirSync(join(akarRepo, induk)).map((n) => join(akarRepo, induk, n, "src"));
}

function nilaiPenanda(sumber: string): string[] {
  return [...sumber.matchAll(/data-rangka=(?:"([^"]+)"|\{["']([^"']+)["']\})/g)].map((m) => m[1] ?? m[2] ?? "");
}

function kumpul(induk: string): string[] {
  return punca(induk).flatMap((dir) => {
    try {
      return senaraiFail(dir).flatMap((f) => nilaiPenanda(readFileSync(f, "utf-8")));
    } catch {
      return []; // a package or app with no src folder
    }
  });
}

describe("data-rangka markers", () => {
  const dalamPakej = kumpul("packages");
  const dalamApp = kumpul("apps");

  it("every value in packages/*/src is a key of kawasan.json", () => {
    expect(dalamPakej.length).toBeGreaterThan(0);
    for (const nilai of dalamPakej) expect(kunciKawasan, `data-rangka="${nilai}"`).toContain(nilai);
  });

  it("every value in apps/*/src is a key of kawasan.json", () => {
    for (const nilai of dalamApp) expect(kunciKawasan, `data-rangka="${nilai}"`).toContain(nilai);
  });

  it("every key of kawasan.json is used at least once in packages/*/src", () => {
    for (const kunci of kunciKawasan) expect(dalamPakej, `no component marks "${kunci}"`).toContain(kunci);
  });

  it("every key has a region name in both message files", () => {
    for (const mesej of [ms, en]) {
      const nama = mesej.xray.kawasan as Record<string, string>;
      expect(Object.keys(nama).sort()).toEqual([...kunciKawasan].sort());
      for (const kunci of kunciKawasan) expect(nama[kunci]?.length).toBeGreaterThan(0);
    }
  });

  it("region names and label words are lowercase (REKA: no ALL CAPS, no capitalised labels)", () => {
    for (const mesej of [ms, en]) {
      for (const teks of [...Object.values(mesej.xray.kawasan), ...Object.values(mesej.xray.label)]) {
        expect(teks).toBe(teks.toLowerCase());
      }
    }
  });
});

describe("X-ray CSS", () => {
  const css = readFileSync(fileURLToPath(new URL("./xray.module.css", import.meta.url)), "utf-8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );

  it("uses no backdrop filter, blur, shadow or raw colour", () => {
    expect(css).not.toMatch(/backdrop-?filter/i);
    expect(css).not.toMatch(/blur\(/);
    expect(css).not.toMatch(/box-shadow|text-shadow|drop-shadow/);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/rgba?\(/);
  });

  it("the overlay does not take pointer events and is hidden in print", () => {
    expect(css).toMatch(/\.lapisan\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/@media print/);
  });

  it("draws the lines with an animation that reduced motion switches off", () => {
    expect(css).toMatch(/@keyframes lukisBingkai/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce\)\s*\{\s*\.lukis \.garis\s*\{\s*animation:\s*none/);
  });

  it("the summary is a compact chip under the top bar on a phone", () => {
    expect(css).toMatch(/\.ringkasan\s*\{[^}]*position:\s*fixed[^}]*top:\s*var\(--tinggi-bar\)[^}]*right:\s*0/);
    expect(css).toMatch(/\.ringkasan\s*\{[^}]*pointer-events:\s*none/);
    expect(css).toMatch(/\.jalur\s*\{[^}]*height:\s*2px/);
  });

  it("shows the full sentence from 768 px and moves the summary to a bottom-left panel from 1024 px", () => {
    expect(css).toMatch(/@media \(min-width:\s*768px\)/);
    const desktop = css.match(/@media \(min-width:\s*1024px\)\s*\{([\s\S]*?)\n\}\n/)?.[1] ?? "";
    expect(desktop).toMatch(/\.ringkasan\s*\{[^}]*bottom:\s*0[^}]*left:\s*0[^}]*width:\s*239px/);
    expect(desktop).toMatch(/\.ringkasan\s*\{[^}]*top:\s*auto/);
    expect(desktop).toMatch(/\.besar\s*\{[^}]*var\(--fon-tajuk\)[^}]*tabular-nums/);
  });
});

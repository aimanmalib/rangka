// Validates R3 (spec pinjam): both message files have identical keys, and every key used in src exists.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const akar = fileURLToPath(new URL(".", import.meta.url));
const bacaMesej = (b: string): unknown => JSON.parse(readFileSync(join(akar, "..", "mesej", `${b}.json`), "utf8"));

function kunciDaun(nilai: unknown, awalan = ""): string[] {
  if (nilai !== null && typeof nilai === "object") {
    return Object.entries(nilai).flatMap(([k, v]) => kunciDaun(v, awalan === "" ? k : `${awalan}.${k}`));
  }
  return [awalan];
}

function nilaiDaun(nilai: unknown, awalan = ""): [string, unknown][] {
  if (nilai !== null && typeof nilai === "object") {
    return Object.entries(nilai).flatMap(([k, v]) => nilaiDaun(v, awalan === "" ? k : `${awalan}.${k}`));
  }
  return [[awalan, nilai]];
}

function failSumber(dir: string): string[] {
  return readdirSync(dir).flatMap((nama) => {
    const laluan = join(dir, nama);
    if (statSync(laluan).isDirectory()) return failSumber(laluan);
    return /\.(ts|tsx)$/.test(nama) && !/\.test\.(ts|tsx)$/.test(nama) ? [laluan] : [];
  });
}

// `const t = await getTranslations("ns")` or `useTranslations("ns")`, then `t("key")` in the same file.
function kunciDipakai(kod: string): string[] {
  const hasil: string[] = [];
  const pengisytiharan = /(\w+)\s*=\s*(?:await\s+)?(?:getTranslations|useTranslations)\(\s*"([^"]+)"\s*\)/g;
  for (const [, pemboleh, ruang] of kod.matchAll(pengisytiharan)) {
    const panggilan = new RegExp(`\\b${pemboleh}\\(\\s*"([^"]+)"`, "g");
    for (const [, kunci] of kod.matchAll(panggilan)) hasil.push(`${ruang}.${kunci}`);
  }
  return hasil;
}

describe("mesej pinjam", () => {
  const ms = bacaMesej("ms");
  const en = bacaMesej("en");

  it("ms.json and en.json have identical keys", () => {
    expect(kunciDaun(ms).sort()).toEqual(kunciDaun(en).sort());
  });

  it("no message is empty", () => {
    for (const fail of [ms, en]) {
      for (const [kunci, nilai] of nilaiDaun(fail)) {
        expect(typeof nilai === "string" && nilai.trim() !== "", kunci).toBe(true);
      }
    }
  });

  it("every message key used in src exists in both files", () => {
    const ada = new Set(kunciDaun(ms));
    const dipakai = failSumber(akar).flatMap((f) => kunciDipakai(readFileSync(f, "utf8")));
    expect(dipakai.length).toBeGreaterThan(0);
    for (const kunci of dipakai) expect(ada.has(kunci), kunci).toBe(true);
  });

  it("the catalogue screen uses its empty-state keys", () => {
    const dipakai = failSumber(akar).flatMap((f) => kunciDipakai(readFileSync(f, "utf8")));
    expect(dipakai).toContain("skrin.barang.kosong.tajuk");
    expect(dipakai).toContain("skrin.barang.kosong.teks");
  });
});

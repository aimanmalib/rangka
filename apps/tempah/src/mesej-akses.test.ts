// Shape checks for the sign-in label and the refusal panel texts (review fixes to task 15, requirement R10).

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Pokok = { [kunci: string]: string | Pokok };

function muat(bahasa: "ms" | "en"): Pokok {
  const url = new URL(`../mesej/${bahasa}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as Pokok;
}

function ambil(pokok: Pokok, laluan: string): string | undefined {
  let semasa: string | Pokok | undefined = pokok;
  for (const bahagian of laluan.split(".")) {
    if (typeof semasa !== "object") return undefined;
    semasa = semasa[bahagian];
  }
  return typeof semasa === "string" ? semasa : undefined;
}

const kunci = ["tempah.akses.tajuk", "tempah.akses.teks", "tempah.masuk.garis"];

describe("mesej Tempah: akses dan masuk", () => {
  const ms = muat("ms");
  const en = muat("en");

  for (const k of kunci) {
    it(`${k} wujud, tidak kosong dan berbeza antara bahasa`, () => {
      const nilaiMs = ambil(ms, k);
      const nilaiEn = ambil(en, k);
      expect(nilaiMs?.trim()).toBeTruthy();
      expect(nilaiEn?.trim()).toBeTruthy();
      expect(nilaiMs).not.toBe(nilaiEn);
    });
  }

  it("tempah.masuk.garis bermula dengan 'tempah ·' dalam kedua-dua bahasa", () => {
    expect(ambil(ms, "tempah.masuk.garis")).toMatch(/^tempah ·/);
    expect(ambil(en, "tempah.masuk.garis")).toMatch(/^tempah ·/);
  });
});

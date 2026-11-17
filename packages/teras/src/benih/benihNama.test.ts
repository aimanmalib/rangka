import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { skemaBenih } from "./benih";

// Bentuk nama benih: "<Peranan> <Organisasi>" — pemegang tempat rekaan, bukan nama orang sebenar.
// Shape of seed names: "<Role> <Organisation>" — invented placeholders, never real people.
const data = skemaBenih.parse(
  JSON.parse(readFileSync(fileURLToPath(new URL("../../benih.json", import.meta.url)), "utf-8")),
);

const hurufBesarAwal = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

describe("benih.json nama ahli", () => {
  it("setiap ahli organisasi bernama peranan + organisasi (pemegang tempat)", () => {
    for (const org of data.organisasi) {
      for (const ahli of org.ahli) {
        const awalan = hurufBesarAwal(ahli.peranan);
        expect(ahli.nama.startsWith(`${awalan} `)).toBe(true);
        expect(ahli.nama.length).toBeGreaterThan(awalan.length + 1);
      }
    }
  });

  it("nama ahli unik dalam satu organisasi", () => {
    for (const org of data.organisasi) {
      const nama = org.ahli.map((a) => a.nama);
      expect(new Set(nama).size).toBe(nama.length);
    }
  });
});

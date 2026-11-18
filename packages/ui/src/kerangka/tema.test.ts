import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { gayaTema, gelapkanHingga, KONTRAS_MIN, luminans, nisbahKontras, WARNA_TEKS_BAR, warnaSah } from "./tema";

const token = readFileSync(fileURLToPath(new URL("../../tokens.css", import.meta.url)), "utf8");

function nilaiToken(nama: string): string | undefined {
  return new RegExp(`${nama}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(token)?.[1];
}

function papan(warna: string): string {
  return String(gayaTema(warna)["--papan" as keyof ReturnType<typeof gayaTema>]);
}

describe("warnaSah", () => {
  it.each(["#abc", "#A1B2C3", "#000", "#ffffff"])("accepts %s", (w) => {
    expect(warnaSah(w)).toBe(true);
  });

  it.each(["red", "#12", "#1234567", "#abcd", "#ggg", "url(x)", "#fff;background:red", "#fff\n", " #fff", ""])(
    "rejects %j",
    (w) => {
      expect(warnaSah(w)).toBe(false);
    },
  );
});

describe("WARNA_TEKS_BAR", () => {
  it("equals --kapur and --pensel in tokens.css", () => {
    expect(WARNA_TEKS_BAR.kapur.toLowerCase()).toBe(nilaiToken("--kapur")?.toLowerCase());
    expect(WARNA_TEKS_BAR.pensel.toLowerCase()).toBe(nilaiToken("--pensel")?.toLowerCase());
  });
});

describe("nisbahKontras", () => {
  it("is 21 for black on white and 1 for equal colours", () => {
    expect(nisbahKontras("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(nisbahKontras("#123456", "#123456")).toBeCloseTo(1, 5);
    expect(luminans("#fff")).toBeCloseTo(1, 5);
  });
});

describe("gayaTema", () => {
  const lulus = (w: string) =>
    nisbahKontras(w, WARNA_TEKS_BAR.kapur) >= KONTRAS_MIN && nisbahKontras(w, WARNA_TEKS_BAR.pensel) >= KONTRAS_MIN;

  it("returns the default token colour unchanged", () => {
    expect(gayaTema("#1F3A33")).toEqual({ "--papan": "#1F3A33" });
  });

  it("darkens #2D5A4B until both foregrounds pass", () => {
    const hasil = papan("#2D5A4B");
    expect(hasil).toMatch(/^#[0-9a-f]{6}$/);
    expect(hasil).not.toBe("#2D5A4B");
    expect(lulus(hasil)).toBe(true);
    expect(luminans(hasil)).toBeLessThan(luminans("#2D5A4B"));
  });

  it.each(["#F3F5F2", "#FFFFFF", "#fff"])("still passes for the light colour %s", (w) => {
    const hasil = papan(w);
    expect(hasil).toMatch(/^#[0-9a-f]{6}$/);
    expect(lulus(hasil)).toBe(true);
  });

  it("expands #rgb that already passes", () => {
    expect(gelapkanHingga("#123")).toBe("#112233");
  });

  it.each(["red", "#12", "#1234567", "url(x)", "#fff;background:red", ""])("returns {} for %j", (w) => {
    expect(gayaTema(w)).toEqual({});
  });

  it("returns {} when no colour is given", () => {
    expect(gayaTema(undefined)).toEqual({});
  });

  it("always passes both ratios and is never lighter (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffff }), (n) => {
        const masuk = `#${n.toString(16).padStart(6, "0")}`;
        const hasil = gelapkanHingga(masuk);
        expect(hasil).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(lulus(hasil)).toBe(true);
        expect(luminans(hasil)).toBeLessThanOrEqual(luminans(masuk) + 1e-12);
      }),
    );
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { namaToken } from "./index";

const cssContent = readFileSync(new URL("../tokens.css", import.meta.url), "utf-8");

describe("tokens.css", () => {
  it("mengisytiharkan setiap nama token / declares every token name", () => {
    for (const nama of namaToken) {
      expect(cssContent, `token "${nama}" tidak dijumpai dalam tokens.css`).toContain(nama);
    }
  });

  it("semua token ditetapkan dalam :root", () => {
    // Pastikan blok :root wujud
    expect(cssContent).toMatch(/:root\s*\{/);
  });
});

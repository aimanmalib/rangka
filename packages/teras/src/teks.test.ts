import { describe, expect, it } from "vitest";
import { panjangAksara } from "./teks";

describe("panjangAksara", () => {
  it("counts an empty string as 0", () => {
    expect(panjangAksara("")).toBe(0);
  });

  it("counts plain letters one each", () => {
    expect(panjangAksara("Kelas")).toBe(5);
  });

  it("counts a character outside the BMP once, not as two UTF-16 units", () => {
    const hurufAstral = String.fromCodePoint(0x1d54f);
    expect(hurufAstral.length).toBe(2);
    expect(panjangAksara(hurufAstral)).toBe(1);
    expect(panjangAksara(`a${hurufAstral}b`)).toBe(3);
  });
});

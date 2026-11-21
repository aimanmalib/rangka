import { describe, expect, it } from "vitest";
import { bacaRgbCss, hexKeRgb, kontras, latarGelap, pilihGayaLabel, type WarnaToken } from "./warna";

// Token values are read from the real tokens.css by the app at run time; here they are fixtures.
const token: WarnaToken = { pensel: [242, 183, 5], dakwat: [20, 32, 43], papan: [31, 58, 51] };

describe("warna", () => {
  it("parses hex and css colours", () => {
    expect(hexKeRgb("#F2B705")).toEqual([242, 183, 5]);
    expect(hexKeRgb("#fff")).toEqual([255, 255, 255]);
    expect(hexKeRgb("oops")).toBeNull();
    expect(bacaRgbCss("rgb(31, 58, 51)")).toEqual({ rgb: [31, 58, 51], alfa: 1 });
    expect(bacaRgbCss("rgba(0, 0, 0, 0)")?.alfa).toBe(0);
    expect(bacaRgbCss("rgb(1 2 3 / 50%)")?.alfa).toBe(0.5);
    expect(bacaRgbCss("transparent")).toBeNull();
  });

  it("contrast is 21 for black on white and symmetric", () => {
    expect(kontras([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(kontras(token.dakwat, token.pensel)).toBe(kontras(token.pensel, token.dakwat));
  });

  it("both label pairs of the token set reach 4.5:1", () => {
    expect(kontras(token.dakwat, token.pensel)).toBeGreaterThanOrEqual(4.5);
    expect(kontras(token.pensel, token.papan)).toBeGreaterThanOrEqual(4.5);
  });

  it("tells dark surfaces from light ones", () => {
    expect(latarGelap(token.papan)).toBe(true);
    expect(latarGelap([243, 245, 242])).toBe(false);
  });

  it("picks the inverted pair on a dark surface and the plain pair on a light one", () => {
    expect(pilihGayaLabel(true, token)).toBe("gelap");
    expect(pilihGayaLabel(false, token)).toBe("terang");
  });

  it("falls back to the other pair when the preferred one is below 4.5:1", () => {
    // --papan changed to something close to --pensel: the dark pair fails, the light pair still passes.
    expect(pilihGayaLabel(true, { ...token, papan: [230, 170, 20] })).toBe("terang");
  });
});

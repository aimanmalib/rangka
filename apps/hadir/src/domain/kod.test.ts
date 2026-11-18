import { describe, expect, it } from "vitest";
import { bentukKodSah, formatKod, janaKod, padanKod } from "./kod";

// Literal test bounds, not the defaults of konfig.json.
const PANJANG_BESAR = 14;

describe("formatKod", () => {
  it("keeps leading zeros", () => {
    expect(formatKod(7, 4)).toBe("0007");
    expect(formatKod(0, 6)).toBe("000000");
  });

  it("handles length 1 and a large length", () => {
    expect(formatKod(9, 1)).toBe("9");
    expect(formatKod(10 ** PANJANG_BESAR - 1, PANJANG_BESAR)).toBe("9".repeat(PANJANG_BESAR));
    expect(formatKod(1, PANJANG_BESAR)).toBe(`${"0".repeat(PANJANG_BESAR - 1)}1`);
  });

  it("throws on a value that does not fit or is not a whole number", () => {
    expect(() => formatKod(10, 1)).toThrow(RangeError);
    expect(() => formatKod(-1, 4)).toThrow(RangeError);
    expect(() => formatKod(1.5, 4)).toThrow(RangeError);
    expect(() => formatKod(Number.NaN, 4)).toThrow(RangeError);
  });

  it("throws on a bad length", () => {
    expect(() => formatKod(0, 0)).toThrow(RangeError);
    expect(() => formatKod(0, 2.5)).toThrow(RangeError);
  });
});

describe("bentukKodSah", () => {
  it("accepts exactly the right number of ASCII digits", () => {
    expect(bentukKodSah("0042", 4)).toBe(true);
    expect(bentukKodSah("7", 1)).toBe(true);
  });

  it("refuses a wrong length", () => {
    expect(bentukKodSah("004", 4)).toBe(false);
    expect(bentukKodSah("00420", 4)).toBe(false);
    expect(bentukKodSah("", 4)).toBe(false);
  });

  it("refuses spaces, signs, letters and separators", () => {
    for (const x of [" 042", "004 ", "+042", "-042", "00a2", "0.42", "0,42", "00\n2"]) {
      expect(bentukKodSah(x, 4)).toBe(false);
    }
  });

  it("refuses full-width and other Unicode digits", () => {
    expect(bentukKodSah("００４２", 4)).toBe(false);
    expect(bentukKodSah("٠٠٤٢", 4)).toBe(false);
  });
});

describe("janaKod", () => {
  it("is formatKod of the drawn value, zero-padded", () => {
    expect(janaKod(4, () => 42)).toBe("0042");
  });

  it("passes 10^panjang as the bound", () => {
    let dilihat = -1;
    janaKod(5, (maks) => {
      dilihat = maks;
      return 0;
    });
    expect(dilihat).toBe(100_000);
  });

  it("works for length 1", () => {
    expect(janaKod(1, () => 9)).toBe("9");
  });

  it("redraws while the result is in elak", () => {
    const nilai = [5, 5, 7, 3];
    let i = 0;
    const kod = janaKod(3, () => nilai[i++] as number, ["005", "007"]);
    expect(kod).toBe("003");
    expect(i).toBe(4);
  });

  it("accepts any iterable for elak and ignores entries of another shape", () => {
    expect(janaKod(2, () => 4, new Set(["05", "xyz", "123"]))).toBe("04");
  });

  it("throws when elak covers every value", () => {
    const semua = Array.from({ length: 10 }, (_, i) => String(i));
    expect(() => janaKod(1, () => 0, semua)).toThrow(RangeError);
  });

  it("throws instead of looping forever when acak keeps returning an excluded value", () => {
    expect(() => janaKod(2, () => 0, ["00"])).toThrow(RangeError);
  });

  it("leaves one value open and finds it", () => {
    const semuaKecuali7 = Array.from({ length: 10 }, (_, i) => String(i)).filter((s) => s !== "7");
    let n = 0;
    expect(janaKod(1, () => (n++ < 6 ? 0 : 7), semuaKecuali7)).toBe("7");
  });
});

describe("padanKod", () => {
  it("is true for equal strings and false for a one-digit difference", () => {
    expect(padanKod("012345", "012345")).toBe(true);
    expect(padanKod("012345", "012346")).toBe(false);
    expect(padanKod("112345", "012345")).toBe(false);
  });

  it("is false, without throwing, for different lengths", () => {
    expect(padanKod("0123", "012345")).toBe(false);
    expect(padanKod("012345", "0123")).toBe(false);
    expect(padanKod("", "0123")).toBe(false);
  });

  it("is false for same-length strings that differ in bytes (multi-byte characters)", () => {
    expect(padanKod("１２３４", "1234")).toBe(false);
  });
});

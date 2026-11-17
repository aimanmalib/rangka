import { describe, expect, it } from "vitest";
import { gabungKawasan, jarakTatal, panjangPx } from "./tatal";

const ruang = { atas: 100, bawah: 600 };
const jarak = 10;

describe("jarakTatal", () => {
  it("scrolls down when the cell is below the space (hidden under the bar)", () => {
    expect(jarakTatal({ atas: 580, bawah: 640 }, ruang, jarak)).toBe(640 - (600 - jarak));
  });

  it("scrolls up (negative) when the cell is above the space", () => {
    expect(jarakTatal({ atas: 50, bawah: 100 }, ruang, jarak)).toBe(50 - (100 + jarak));
  });

  it("returns 0 when the cell is already inside the margins", () => {
    expect(jarakTatal({ atas: 110, bawah: 590 }, ruang, jarak)).toBe(0);
    expect(jarakTatal({ atas: 300, bawah: 344 }, ruang, jarak)).toBe(0);
  });

  it("aligns the top of a cell taller than the space", () => {
    expect(jarakTatal({ atas: 400, bawah: 1200 }, ruang, jarak)).toBe(400 - (100 + jarak));
    expect(jarakTatal({ atas: -300, bawah: 700 }, ruang, jarak)).toBe(-300 - (100 + jarak));
  });
});

describe("gabungKawasan", () => {
  it("returns the cell itself when there is no next cell", () => {
    const a = { atas: 300, bawah: 344 };
    expect(gabungKawasan(a, null)).toEqual(a);
  });

  it("spans the top of the cell to the bottom of the next cell", () => {
    expect(gabungKawasan({ atas: 300, bawah: 344 }, { atas: 344, bawah: 388 })).toEqual({ atas: 300, bawah: 388 });
  });

  it("makes jarakTatal reveal the next cell, or align the top when too tall", () => {
    const gabung = gabungKawasan({ atas: 540, bawah: 584 }, { atas: 584, bawah: 628 });
    expect(jarakTatal(gabung, ruang, jarak)).toBe(628 - (600 - jarak));
    const tinggi = gabungKawasan({ atas: 300, bawah: 344 }, { atas: 344, bawah: 1000 });
    expect(jarakTatal(tinggi, ruang, jarak)).toBe(300 - (100 + jarak));
  });
});

describe("panjangPx", () => {
  it("reads px and rem, else the fallback", () => {
    expect(panjangPx("12px", 1)).toBe(12);
    expect(panjangPx(" 0.5rem ", 1)).toBe(8);
    expect(panjangPx("", 7)).toBe(7);
    expect(panjangPx("calc(1px)", 7)).toBe(7);
  });
});

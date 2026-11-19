import { describe, expect, it } from "vitest";
import { gabungTepi, jarakTatal, panjangPx } from "./tatal";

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

  it("puts the cell top at the top of a small space instead of clipping the bottom", () => {
    const kecil = { atas: 100, bawah: 180 };
    const sel = { atas: 120, bawah: 232 };
    expect(sel.atas - jarakTatal(sel, kecil, 8)).toBe(kecil.atas + 8);
  });

  it("brings a field hidden under a top bar fully below it", () => {
    const bar = { atas: 56, bawah: 584 };
    const jauh = jarakTatal({ atas: 20, bawah: 120 }, bar, jarak);
    expect(20 - jauh).toBe(56 + jarak);
  });
});

describe("gabungTepi", () => {
  it("spans all boxes", () => {
    expect(
      gabungTepi([
        { atas: 300, bawah: 390 },
        { atas: 400, bawah: 460 },
      ]),
    ).toEqual({ atas: 300, bawah: 460 });
  });

  it("gives a zero box for an empty list", () => {
    expect(gabungTepi([])).toEqual({ atas: 0, bawah: 0 });
  });

  it("field plus result hidden under the bottom bar scrolls both into the room", () => {
    const sel = gabungTepi([
      { atas: 400, bawah: 490 },
      { atas: 500, bawah: 607 },
    ]);
    const jauh = jarakTatal(sel, { atas: 56, bawah: 576 }, jarak);
    expect(sel.bawah - jauh).toBe(576 - jarak);
  });

  it("field plus result taller than the room puts the field top at the top of the room", () => {
    const sel = gabungTepi([
      { atas: 400, bawah: 490 },
      { atas: 500, bawah: 900 },
    ]);
    const jauh = jarakTatal(sel, { atas: 56, bawah: 576 }, jarak);
    expect(sel.atas - jauh).toBe(56 + jarak);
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

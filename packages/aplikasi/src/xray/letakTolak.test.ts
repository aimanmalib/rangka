// Rule: when no clean position exists, a label may go below its frame pushed down past the labels/summary that block it.
// Validates R10 (every phone screen gets a label; labels never overlap each other or the summary).

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  bertindih,
  calonTolakBawah,
  JARAK_LABEL,
  JARAK_TEPI,
  type Kotak,
  letakLabel,
  type Segi,
  TINGGI_LABEL,
} from "./letak";

describe("letakLabel: pushed below", () => {
  const vp320 = { lebar: 320, tinggi: 640 };
  const bar: Kotak = { left: 0, top: 0, width: 320, height: 56 };
  const chip: Segi = { kiri: 146, atas: 56, lebar: 170, tinggi: 24 };

  it("320 px: the bar label goes below the right-aligned summary chip", () => {
    const l = letakLabel(bar, 190, vp320, [chip]);
    expect(l).not.toBeNull();
    expect(l?.kiri).toBe(JARAK_TEPI);
    expect(l?.atas).toBe(chip.atas + chip.tinggi + JARAK_LABEL);
    if (l !== null) expect(bertindih(l, chip, JARAK_LABEL)).toBe(false);
  });

  it("a clean position still wins when the chip leaves room", () => {
    const kecil: Segi = { kiri: 250, atas: 56, lebar: 60, tinggi: 24 };
    expect(letakLabel(bar, 100, vp320, [kecil])?.atas).toBe(bar.top + bar.height);
  });

  it("gives up when the push would pass the bound (2 label heights + gaps)", () => {
    const tinggi = 3 * (TINGGI_LABEL + JARAK_LABEL);
    const tebal: Segi = { kiri: 0, atas: 56, lebar: 320, tinggi };
    expect(calonTolakBawah(bar, 190, vp320, [tebal])).toBeNull();
  });

  it("pushes past two stacked obstacles", () => {
    const a: Segi = { kiri: 0, atas: 56, lebar: 320, tinggi: 10 };
    const b: Segi = { kiri: 0, atas: 68, lebar: 320, tinggi: 10 };
    const l = calonTolakBawah(bar, 100, vp320, [a, b]);
    expect(l?.atas).toBe(b.atas + b.tinggi + JARAK_LABEL);
  });

  const arbKotak = fc.record({
    left: fc.integer({ min: 0, max: 300 }),
    top: fc.integer({ min: 0, max: 500 }),
    width: fc.integer({ min: 20, max: 320 }),
    height: fc.integer({ min: 10, max: 120 }),
  });
  const arbSegi = fc.record({
    kiri: fc.integer({ min: 0, max: 300 }),
    atas: fc.integer({ min: 0, max: 600 }),
    lebar: fc.integer({ min: 10, max: 320 }),
    tinggi: fc.integer({ min: 10, max: 60 }),
  });

  it("property: the pushed candidate never overlaps and stays within the bound and the viewport", () => {
    fc.assert(
      fc.property(
        arbKotak,
        fc.array(arbSegi, { maxLength: 6 }),
        fc.integer({ min: 40, max: 300 }),
        (kotak, terpakai, lebar) => {
          const c = calonTolakBawah(kotak, lebar, vp320, terpakai);
          if (c === null) return;
          const bawah = kotak.top + kotak.height;
          expect(terpakai.some((t) => bertindih(c, t, JARAK_LABEL))).toBe(false);
          expect(c.atas).toBeGreaterThanOrEqual(bawah);
          expect(c.atas).toBeLessThanOrEqual(bawah + 2 * (TINGGI_LABEL + JARAK_LABEL));
          expect(c.atas + c.tinggi).toBeLessThanOrEqual(vp320.tinggi - JARAK_TEPI);
          expect(c.kiri).toBeGreaterThanOrEqual(JARAK_TEPI);
          expect(c.kiri + c.lebar).toBeLessThanOrEqual(vp320.lebar - JARAK_TEPI);
        },
      ),
    );
  });
});

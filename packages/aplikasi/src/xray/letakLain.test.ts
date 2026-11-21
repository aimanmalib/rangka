// Rule: a label position crossing ANOTHER region's frame ranks below every position that does not.
// Used only when no clean position exists. Validates R10 (labels never hide the content they annotate).

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bertindih, calonLetak, JARAK_LABEL, type Kotak, letakLabel, segiKotak, TINGGI_LABEL } from "./letak";

const vp = { lebar: 1440, tinggi: 900 };

describe("letakLabel: frames of other regions", () => {
  // The report page: h1 box directly above a short nav box, free space below.
  const h1: Kotak = { left: 240, top: 100, width: 420, height: 40 };
  const nav: Kotak = { left: 240, top: 140, width: 220, height: 36 };

  it("puts the nav label below the nav, not on the h1 text", () => {
    const l = letakLabel(nav, 120, vp, [], [h1]);
    expect(l).not.toBeNull();
    expect(l?.atas).toBe(nav.top + nav.height);
  });

  it("without the other frame the old order is kept (above first)", () => {
    expect(letakLabel(nav, 120, vp, [], [])?.atas).toBe(nav.top - TINGGI_LABEL);
  });

  it("uses a crossing position when no clean one exists", () => {
    const bawah: Kotak = { left: 0, top: nav.top + nav.height, width: 1440, height: 200 };
    const l = letakLabel(nav, 120, vp, [], [h1, bawah]);
    expect(l).not.toBeNull();
  });

  it("never overlaps another label or the summary, even when it has to cross a frame", () => {
    const ringkasan = { kiri: 240, atas: nav.top + nav.height, lebar: 400, tinggi: 24 };
    const l = letakLabel(nav, 120, vp, [ringkasan], [h1]);
    if (l !== null) expect(bertindih(l, ringkasan, JARAK_LABEL)).toBe(false);
  });

  const arbKotak = fc.record({
    left: fc.integer({ min: 0, max: 1200 }),
    top: fc.integer({ min: 30, max: 800 }),
    width: fc.integer({ min: 20, max: 400 }),
    height: fc.integer({ min: 10, max: 120 }),
  });

  it("property: whenever a clean candidate exists, the chosen one is clean", () => {
    fc.assert(
      fc.property(
        arbKotak,
        fc.array(arbKotak, { maxLength: 6 }),
        fc.integer({ min: 40, max: 200 }),
        (kotak, lain, lebar) => {
          const l = letakLabel(kotak, lebar, vp, [], lain);
          const adaBersih = calonLetak(kotak, lebar, vp).some((c) => !lain.some((k) => bertindih(c, segiKotak(k))));
          if (adaBersih) {
            expect(l).not.toBeNull();
            if (l !== null) expect(lain.some((k) => bertindih(l, segiKotak(k)))).toBe(false);
          }
        },
      ),
    );
  });
});

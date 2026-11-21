import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  bertindih,
  calonLetak,
  JARAK_LABEL,
  JARAK_TEPI,
  letakLabel,
  PECAHAN_KOTAK_TINGGI,
  type Segi,
  TINGGI_LABEL,
} from "./letak";

const arbVp = fc.record({ lebar: fc.integer({ min: 100, max: 2400 }), tinggi: fc.integer({ min: 100, max: 1600 }) });
const arbKotak = fc.record({
  left: fc.integer({ min: -500, max: 3000 }),
  top: fc.integer({ min: -2000, max: 2500 }),
  width: fc.integer({ min: 1, max: 3000 }),
  height: fc.integer({ min: 1, max: 3000 }),
});
const arbSegi = fc.record({
  kiri: fc.integer({ min: -100, max: 2400 }),
  atas: fc.integer({ min: -100, max: 1600 }),
  lebar: fc.integer({ min: 1, max: 600 }),
  tinggi: fc.integer({ min: 1, max: 400 }),
});

function dalamPandang(s: Segi, vp: { lebar: number; tinggi: number }): boolean {
  return (
    s.kiri >= JARAK_TEPI &&
    s.kiri + s.lebar <= vp.lebar - JARAK_TEPI &&
    s.atas >= JARAK_TEPI &&
    s.atas + s.tinggi <= vp.tinggi - JARAK_TEPI
  );
}

describe("bertindih", () => {
  it("is symmetric, true for a rectangle with itself, and false for touching edges", () => {
    fc.assert(
      fc.property(arbSegi, arbSegi, (a, b) => {
        expect(bertindih(a, b)).toBe(bertindih(b, a));
        expect(bertindih(a, a)).toBe(true);
      }),
    );
    const a = { kiri: 0, atas: 0, lebar: 10, tinggi: 10 };
    expect(bertindih(a, { kiri: 10, atas: 0, lebar: 10, tinggi: 10 })).toBe(false);
    expect(bertindih(a, { kiri: 10, atas: 0, lebar: 10, tinggi: 10 }, 2)).toBe(true);
  });
});

describe("calonLetak (properties)", () => {
  it("every candidate is inside the viewport with a 4 px margin, and never wider than the room", () => {
    fc.assert(
      fc.property(arbKotak, fc.integer({ min: 10, max: 5000 }), arbVp, (kotak, lebarLabel, vp) => {
        for (const c of calonLetak(kotak, lebarLabel, vp)) {
          expect(dalamPandang(c, vp)).toBe(true);
          expect(c.lebar).toBe(Math.min(lebarLabel, vp.lebar - 2 * JARAK_TEPI));
          expect(c.tinggi).toBe(TINGGI_LABEL);
        }
      }),
    );
  });

  it("is outside the frame (above or below its edge) unless the box is tall (≥ 40 % of the viewport)", () => {
    fc.assert(
      fc.property(arbKotak, arbVp, (kotak, vp) => {
        fc.pre(kotak.height < PECAHAN_KOTAK_TINGGI * vp.tinggi);
        for (const c of calonLetak(kotak, 120, vp)) {
          const kakiAtas = c.atas + c.tinggi <= kotak.top;
          const bawah = c.atas >= kotak.top + kotak.height;
          expect(kakiAtas || bawah).toBe(true);
        }
      }),
    );
  });
});

describe("letakLabel (properties)", () => {
  it("never overlaps anything already used, and is null only when every candidate collides", () => {
    fc.assert(
      fc.property(
        arbKotak,
        fc.integer({ min: 10, max: 600 }),
        arbVp,
        fc.array(arbSegi, { maxLength: 8 }),
        (kotak, lebar, vp, terpakai) => {
          const l = letakLabel(kotak, lebar, vp, terpakai);
          if (l !== null) {
            for (const t of terpakai) expect(bertindih(l, t, JARAK_LABEL)).toBe(false);
          } else {
            for (const c of calonLetak(kotak, lebar, vp)) {
              expect(terpakai.some((t) => bertindih(c, t, JARAK_LABEL))).toBe(true);
            }
          }
        },
      ),
    );
  });
});

describe("letakLabel (rules)", () => {
  const vp = { lebar: 800, tinggi: 600 };

  it("puts the label above the top edge, its bottom touching the line, left-aligned with the frame", () => {
    const l = letakLabel({ left: 100, top: 200, width: 300, height: 200 }, 150, vp, []);
    expect(l).toEqual({ kiri: 100, atas: 200 - TINGGI_LABEL, lebar: 150, tinggi: TINGGI_LABEL });
  });

  it("puts the label below the bottom edge when there is no room above", () => {
    const l = letakLabel({ left: 0, top: 0, width: 800, height: 56 }, 150, vp, []);
    expect(l).toMatchObject({ kiri: JARAK_TEPI, atas: 56 });
  });

  it("moves below when above is taken, then slides along the edge when both are taken", () => {
    const kotak = { left: 100, top: 200, width: 400, height: 100 };
    const atas = letakLabel(kotak, 150, vp, []);
    if (atas === null) throw new Error("expected a placement");
    const bawah = letakLabel(kotak, 150, vp, [atas]);
    expect(bawah).toMatchObject({ kiri: 100, atas: 300 });
    if (bawah === null) throw new Error("expected a placement");
    const geser = letakLabel(kotak, 150, vp, [atas, bawah]);
    expect(geser).not.toBeNull();
    expect(geser?.kiri).toBeGreaterThan(100);
    expect(geser?.kiri).toBeLessThanOrEqual(kotak.left + kotak.width - 150);
  });

  it("is wider than its frame when it has to be (the frame is narrow), staying inside the viewport", () => {
    const l = letakLabel({ left: 700, top: 200, width: 40, height: 100 }, 150, vp, []);
    expect(l?.lebar).toBe(150);
    expect(l?.kiri).toBe(vp.lebar - JARAK_TEPI - 150);
  });

  it("clamps (ellipsis) only a label wider than the viewport", () => {
    const l = letakLabel({ left: 0, top: 200, width: 320, height: 100 }, 900, { lebar: 320, tinggi: 600 }, []);
    expect(l).toMatchObject({ kiri: JARAK_TEPI, lebar: 320 - 2 * JARAK_TEPI });
  });

  it("uses the inside of a box taller than the viewport as the last resort, pinned to the viewport top", () => {
    const l = letakLabel({ left: 10, top: -300, width: 300, height: 1200 }, 150, vp, []);
    expect(l).toMatchObject({ kiri: 10, atas: JARAK_TEPI });
  });

  it("pushes the label down past a summary strip under the frame (within 2 label heights + gaps)", () => {
    const kotak = { left: 0, top: 0, width: 320, height: 56 };
    const ringkasan = { kiri: 0, atas: 56, lebar: 320, tinggi: 24 };
    const l = letakLabel(kotak, 150, { lebar: 320, tinggi: 600 }, [ringkasan]);
    expect(l).toEqual({ kiri: JARAK_TEPI, atas: 56 + 24 + JARAK_LABEL, lebar: 150, tinggi: TINGGI_LABEL });
  });

  it("never goes inside a box shorter than 40 % of the viewport: no label when outside, even pushed, is blocked", () => {
    const kotak = { left: 0, top: 0, width: 320, height: 56 };
    // Strip so deep that the pushed position would lie beyond 2 label heights + gaps below the frame.
    const ringkasan = { kiri: 0, atas: 56, lebar: 320, tinggi: 200 };
    expect(letakLabel(kotak, 150, { lebar: 320, tinggi: 600 }, [ringkasan])).toBeNull();
  });

  describe("tall box (the navigation rail): inside, along the bottom edge", () => {
    // Rail: 240 px wide, from below the bar (56) to the viewport bottom; the bar label sits above and nothing fits below.
    const rel = { left: 0, top: 56, width: 240, height: 544 };
    const bar = { kiri: 0, atas: 36, lebar: 200, tinggi: TINGGI_LABEL };

    it("takes the bottom edge, left aligned, when above is taken and below is off-screen", () => {
      const l = letakLabel(rel, 150, vp, [bar]);
      expect(l).toEqual({
        kiri: JARAK_TEPI,
        atas: vp.tinggi - JARAK_TEPI - TINGGI_LABEL,
        lebar: 150,
        tinggi: TINGGI_LABEL,
      });
    });

    it("goes just above the summary panel when the panel sits at the bottom of the box", () => {
      const panel = { kiri: 0, atas: 480, lebar: 239, tinggi: 120 };
      const l = letakLabel(rel, 150, vp, [bar, panel]);
      expect(l).toMatchObject({ kiri: JARAK_TEPI, atas: panel.atas - JARAK_LABEL - TINGGI_LABEL });
      expect(bertindih(l as Segi, panel, JARAK_LABEL)).toBe(false);
    });

    it("gives no label when the room above the panel is outside the box", () => {
      const panel = { kiri: 0, atas: 60, lebar: 239, tinggi: 540 };
      expect(letakLabel(rel, 150, vp, [bar, panel])).toBeNull();
    });

    it("is not offered for a box shorter than 40 % of the viewport", () => {
      const kotak = { left: 0, top: 100, width: 240, height: PECAHAN_KOTAK_TINGGI * vp.tinggi - 1 };
      for (const c of calonLetak(kotak, 150, vp)) {
        expect(c.atas + c.tinggi <= kotak.top || c.atas >= kotak.top + kotak.height).toBe(true);
      }
    });
  });
});

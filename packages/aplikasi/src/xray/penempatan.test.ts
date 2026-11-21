// Placement of labels as a whole: the repeat rule, shortening by viewport width, the summary rect and the no-overlap properties.
// The pure geometry is in letak.test.ts; the DOM-free pipeline pieces are in susun.test.tsx.

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bertindih, JARAK_LABEL, type Segi, TINGGI_LABEL } from "./letak";
import { type SumberKotak, susunLapisan } from "./susun";

const vp = { lebar: 390, tinggi: 800 };
const kotak = (kunci: string, left: number, top: number, width: number, height: number): SumberKotak => ({
  kunci,
  rect: { left, top, width, height },
  permukaanGelap: false,
});

const dasar = {
  vp,
  varianUntuk: (k: string) => [`rangka · ${k}`],
  pendekUntuk: (k: string) => `rangka · ${k}`,
  ukurLebar: (teks: string) => teks.length * 7,
  gayaUntuk: () => "terang" as const,
  ringkasan: null,
};

describe("susunLapisan placement", () => {
  const bar = kotak("bar", 0, 0, 390, 56);
  const bahasa = kotak("bahasa", 250, 6, 90, 44);
  const masuk = kotak("masuk", 16, 120, 358, 300);

  it("labels the page area above its frame and the bar below it, all four px inside the viewport", () => {
    const item = susunLapisan({ ...dasar, sumber: [bar, bahasa, masuk] });
    expect(item.map((i) => i.label?.teks)).toEqual(["rangka · bar", "rangka · bahasa", "rangka · masuk"]);
    expect(item[2]?.label?.atas).toBe(120 - TINGGI_LABEL);
    expect(item[0]?.label?.atas).toBe(56);
  });

  it("keeps labels off the summary: a thin strip under the bar pushes the bar labels below it", () => {
    const ringkasan: Segi = { kiri: 0, atas: 56, lebar: 390, tinggi: 24 };
    const item = susunLapisan({ ...dasar, sumber: [bar, bahasa, masuk], ringkasan });
    expect(item.map((i) => i.label === null)).toEqual([false, false, false]);
    expect(item[0]?.label?.atas).toBe(56 + 24 + JARAK_LABEL);
    for (const i of item) if (i.label !== null) expect(bertindih(i.label, ringkasan)).toBe(false);
  });

  it("keeps labels off the summary: a deep strip under the bar leaves the bar items without a label", () => {
    const ringkasan: Segi = { kiri: 0, atas: 56, lebar: 390, tinggi: 200 };
    const item = susunLapisan({ ...dasar, sumber: [bar, bahasa, masuk], ringkasan });
    expect(item.map((i) => i.label === null)).toEqual([true, true, false]);
    for (const i of item) if (i.label !== null) expect(bertindih(i.label, ringkasan)).toBe(false);
  });

  it("gives the full label to the first instance of a key and the short label to the repeats", () => {
    const item = susunLapisan({
      ...dasar,
      sumber: [kotak("borang", 16, 100, 300, 80), kotak("borang", 16, 200, 300, 80), kotak("borang", 16, 300, 300, 80)],
      varianUntuk: () => ["rangka · borang · R7 · sesi P4b-2"],
      pendekUntuk: () => "rangka · borang",
    });
    expect(item.map((i) => i.label?.teks)).toEqual([
      "rangka · borang · R7 · sesi P4b-2",
      "rangka · borang",
      "rangka · borang",
    ]);
  });

  it("a repeat with no free room shows its frame only", () => {
    const item = susunLapisan({
      ...dasar,
      sumber: [kotak("borang", 16, 100, 300, 80), kotak("borang", 16, 130, 300, 80)],
      varianUntuk: () => ["PENUH"],
      pendekUntuk: () => "PENDEK",
      // A summary block covers everything below the first label, so the repeat has neither a free spot above nor below.
      ringkasan: { kiri: 0, atas: 105, lebar: 390, tinggi: 400 },
    });
    expect(item.map((i) => i.label?.teks)).toEqual(["PENUH", undefined]);
    expect(item).toHaveLength(2);
  });

  it("keeps the full label on the first instance when the pushed position below it is free", () => {
    const item = susunLapisan({
      ...dasar,
      sumber: [kotak("borang", 16, 10, 300, 30), kotak("borang", 16, 200, 300, 30)],
      varianUntuk: () => ["PENUH"],
      pendekUntuk: () => "PENDEK",
      ukurLebar: () => 50,
      ringkasan: { kiri: 0, atas: 40, lebar: 390, tinggi: 30 },
    });
    expect(item.map((i) => i.label?.teks)).toEqual(["PENUH", "PENDEK"]);
  });

  it("hands the full label to the next instance when the first has no room, even pushed", () => {
    const item = susunLapisan({
      ...dasar,
      sumber: [kotak("borang", 16, 10, 300, 30), kotak("borang", 16, 500, 300, 30)],
      varianUntuk: () => ["PENUH"],
      pendekUntuk: () => "PENDEK",
      ukurLebar: () => 50,
      // Deep strip: above the first is off-screen, below it the pushed spot would be beyond the push limit.
      ringkasan: { kiri: 0, atas: 40, lebar: 390, tinggi: 400 },
    });
    expect(item.map((i) => i.label?.teks)).toEqual([undefined, "PENUH"]);
  });

  it("drops credits, then the spec ref, only when a version is wider than the viewport", () => {
    const varian = ["A".repeat(60), "B".repeat(40), "C".repeat(10)];
    const jalankan = (lebarHuruf: number) =>
      susunLapisan({
        ...dasar,
        sumber: [masuk],
        varianUntuk: () => varian,
        ukurLebar: (teks) => teks.length * lebarHuruf,
      })[0]?.label;
    expect(jalankan(5)?.teks).toBe(varian[0]); // 314 fits in 382
    expect(jalankan(8)?.teks).toBe(varian[1]); // 60 x 8 + 14 is too wide, 40 x 8 + 14 = 334 fits
    expect(jalankan(40)?.teks).toBe(varian[2]); // even the shortest is wider: kept and clamped, never dropped
    expect(jalankan(40)?.lebar).toBe(vp.lebar - 8);
  });
});

describe("susunLapisan (properties)", () => {
  const arbKotakSumber = fc.record({
    kunci: fc.constantFrom("bar", "borang", "navigasi", "jadual", "akaun"),
    rect: fc.record({
      left: fc.integer({ min: -50, max: 1500 }),
      top: fc.integer({ min: -400, max: 1200 }),
      width: fc.integer({ min: 0, max: 1500 }),
      height: fc.integer({ min: 0, max: 1500 }),
    }),
    permukaanGelap: fc.boolean(),
  });
  const arbVp = fc.record({ lebar: fc.integer({ min: 280, max: 1600 }), tinggi: fc.integer({ min: 300, max: 1100 }) });
  const arbRingkasan = fc.option(
    fc.record({
      kiri: fc.integer({ min: 0, max: 1200 }),
      atas: fc.integer({ min: 0, max: 900 }),
      lebar: fc.integer({ min: 1, max: 600 }),
      tinggi: fc.integer({ min: 1, max: 200 }),
    }),
    { nil: null },
  );

  it("placed labels never intersect each other or the summary, and all lie inside the viewport", () => {
    fc.assert(
      fc.property(
        fc.array(arbKotakSumber, { maxLength: 30 }),
        arbVp,
        arbRingkasan,
        fc.integer({ min: 3, max: 9 }),
        (sumber, viewport, ringkasan, lebarHuruf) => {
          const item = susunLapisan({
            sumber,
            vp: viewport,
            varianUntuk: (k) => [`rangka · ${k} · R7 · sesi P4b-2 · 12.99 kredit`, `rangka · ${k} · sesi P4b-2`],
            pendekUntuk: (k) => `rangka · ${k}`,
            ukurLebar: (teks) => teks.length * lebarHuruf,
            gayaUntuk: () => "terang",
            ringkasan,
          });
          const label = item.flatMap((i) => (i.label === null ? [] : [i.label]));
          label.forEach((a, n) => {
            expect(a.kiri).toBeGreaterThanOrEqual(4);
            expect(a.kiri + a.lebar).toBeLessThanOrEqual(viewport.lebar - 4);
            expect(a.atas).toBeGreaterThanOrEqual(4);
            expect(a.atas + a.tinggi).toBeLessThanOrEqual(viewport.tinggi - 4);
            if (ringkasan !== null) expect(bertindih(a, ringkasan)).toBe(false);
            for (const b of label.slice(n + 1)) expect(bertindih(a, b)).toBe(false);
          });
        },
      ),
    );
  });

  it("the full label (the first version) is used at most once per key", () => {
    fc.assert(
      fc.property(fc.array(arbKotakSumber, { maxLength: 30 }), arbVp, (sumber, viewport) => {
        const item = susunLapisan({
          ...dasar,
          sumber,
          vp: viewport,
          varianUntuk: (k) => [`PENUH ${k}`],
          pendekUntuk: (k) => `pendek ${k}`,
          ukurLebar: (teks) => teks.length * 6,
        });
        const penuh = item.flatMap((i) => (i.label?.teks.startsWith("PENUH") ? [i.label.teks] : []));
        expect(new Set(penuh).size).toBe(penuh.length);
      }),
    );
  });
});

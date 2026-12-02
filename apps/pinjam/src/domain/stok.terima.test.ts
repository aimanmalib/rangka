// J15 acceptance check, written by Claude Code (orchestrator) BEFORE both Kiro sessions and never shown to Kiro.
// The same file (same sha256) is run against the vibe branch and the spec branch. It only checks the interface and
// rules given word for word in both prompts.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bolehPinjam, stokTersedia } from "./stok";

const T = Date.UTC(2030, 0, 15, 12);
const J = 3_600_000;

describe("J15 acceptance: stokTersedia", () => {
  it("no loans: the whole quantity", () => {
    expect(stokTersedia(4, [], T)).toBe(4);
  });
  it("loans out now take their units", () => {
    expect(
      stokTersedia(
        5,
        [
          { bilangan: 2, mulaPada: T - J },
          { bilangan: 1, mulaPada: T - 2 * J, dipulangkanPada: null },
        ],
        T,
      ),
    ).toBe(2);
  });
  it("a loan that starts exactly now is out", () => {
    expect(stokTersedia(3, [{ bilangan: 1, mulaPada: T }], T)).toBe(2);
  });
  it("a loan that starts later is not out yet", () => {
    expect(stokTersedia(3, [{ bilangan: 2, mulaPada: T + J }], T)).toBe(3);
  });
  it("a loan returned exactly now (or before) is back", () => {
    expect(stokTersedia(3, [{ bilangan: 2, mulaPada: T - 5 * J, dipulangkanPada: T }], T)).toBe(3);
    expect(stokTersedia(3, [{ bilangan: 2, mulaPada: T - 5 * J, dipulangkanPada: T - J }], T)).toBe(3);
  });
  it("a loan to be returned later is still out", () => {
    expect(stokTersedia(3, [{ bilangan: 2, mulaPada: T - 5 * J, dipulangkanPada: T + J }], T)).toBe(1);
  });
  it("never below zero when more units are out than the quantity", () => {
    expect(
      stokTersedia(
        2,
        [
          { bilangan: 2, mulaPada: T - J },
          { bilangan: 3, mulaPada: T - J },
        ],
        T,
      ),
    ).toBe(0);
  });
  it("an invalid quantity gives 0", () => {
    expect(stokTersedia(-1, [], T)).toBe(0);
    expect(stokTersedia(2.5, [], T)).toBe(0);
    expect(stokTersedia(Number.NaN, [], T)).toBe(0);
  });
  it("property: 0 <= available <= quantity", () => {
    const pinjaman = fc.array(
      fc.record({
        bilangan: fc.integer({ min: 1, max: 6 }),
        mulaPada: fc.integer({ min: T - 100 * J, max: T + 100 * J }),
        dipulangkanPada: fc.option(fc.integer({ min: T - 100 * J, max: T + 200 * J }), { nil: null }),
      }),
      { maxLength: 8 },
    );
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20 }), pinjaman, (kuantiti, senarai) => {
        const ada = stokTersedia(kuantiti, senarai, T);
        return Number.isInteger(ada) && ada >= 0 && ada <= kuantiti;
      }),
      { numRuns: 200 },
    );
  });
});

describe("J15 acceptance: bolehPinjam", () => {
  const keluar = [{ bilangan: 2, mulaPada: T - J }];
  it("true up to the units available", () => {
    expect(bolehPinjam(5, keluar, 3, T, 10)).toBe(true);
    expect(bolehPinjam(5, keluar, 1, T, 10)).toBe(true);
  });
  it("false above the units available", () => {
    expect(bolehPinjam(5, keluar, 4, T, 10)).toBe(false);
  });
  it("false above the per-loan limit even when stock is there", () => {
    expect(bolehPinjam(20, [], 6, T, 5)).toBe(false);
    expect(bolehPinjam(20, [], 5, T, 5)).toBe(true);
  });
  it("false for a count that is not a whole number of at least 1", () => {
    for (const n of [0, -1, 1.5, Number.NaN]) expect(bolehPinjam(5, [], n, T, 10)).toBe(false);
  });
  it("false when nothing is left", () => {
    expect(bolehPinjam(2, [{ bilangan: 2, mulaPada: T - J }], 1, T, 10)).toBe(false);
  });
});

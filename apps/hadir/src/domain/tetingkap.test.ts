import { describe, expect, it } from "vitest";
import { bakiMs, indeksTetingkap, mulaTetingkap, tetingkapDiterima } from "./tetingkap";

// Literal fixtures: a start that is not a round number, and a rotation that is not a default.
const mula = 1_700_000_123_457;
const saat = 7;
const L = saat * 1000;

describe("indeksTetingkap", () => {
  it("is null before mula and 0 at mula", () => {
    expect(indeksTetingkap(mula, saat, mula - 1)).toBeNull();
    expect(indeksTetingkap(mula, saat, mula)).toBe(0);
  });

  it("changes exactly on the window edge: edge - 1, edge, edge + 1", () => {
    const tepi = mula + 3 * L;
    expect(indeksTetingkap(mula, saat, tepi - 1)).toBe(2);
    expect(indeksTetingkap(mula, saat, tepi)).toBe(3);
    expect(indeksTetingkap(mula, saat, tepi + 1)).toBe(3);
  });

  it("does not depend on the time zone of the machine (pure integer formula)", () => {
    // A span that holds a daylight-saving change somewhere in the world still gives uniform windows.
    const dst = Date.UTC(2026, 2, 8, 7, 0, 0);
    expect(indeksTetingkap(dst, 30, dst + 30_000 * 1000)).toBe(1000);
  });
});

describe("mulaTetingkap", () => {
  it("is mula + n × rotation and matches indeksTetingkap at its own start", () => {
    expect(mulaTetingkap(mula, saat, 0)).toBe(mula);
    expect(mulaTetingkap(mula, saat, 5)).toBe(mula + 5 * L);
    expect(indeksTetingkap(mula, saat, mulaTetingkap(mula, saat, 5))).toBe(5);
    expect(indeksTetingkap(mula, saat, mulaTetingkap(mula, saat, 5) - 1)).toBe(4);
  });
});

describe("bakiMs", () => {
  it("is null before mula", () => {
    expect(bakiMs(mula, saat, mula - 1)).toBeNull();
  });

  it("is a full window at mula and on every edge", () => {
    expect(bakiMs(mula, saat, mula)).toBe(L);
    expect(bakiMs(mula, saat, mula + 4 * L)).toBe(L);
  });

  it("is 1 ms in the last millisecond of a window", () => {
    expect(bakiMs(mula, saat, mula + L - 1)).toBe(1);
    expect(bakiMs(mula, saat, mula + 4 * L - 1)).toBe(1);
  });

  it("counts down inside a window", () => {
    expect(bakiMs(mula, saat, mula + 1)).toBe(L - 1);
    expect(bakiMs(mula, saat, mula + 2 * L + 2500)).toBe(L - 2500);
  });

  it("works for a rotation of 1 second", () => {
    expect(bakiMs(mula, 1, mula + 999)).toBe(1);
    expect(bakiMs(mula, 1, mula + 1000)).toBe(1000);
  });
});

describe("tetingkapDiterima", () => {
  it("is [n] without grace, also for n = 0", () => {
    expect(tetingkapDiterima(5, 0)).toEqual([5]);
    expect(tetingkapDiterima(0, 0)).toEqual([0]);
  });

  it("adds n - 1 only with grace and n >= 1", () => {
    expect(tetingkapDiterima(5, 1)).toEqual([5, 4]);
    expect(tetingkapDiterima(1, 1)).toEqual([1, 0]);
    expect(tetingkapDiterima(0, 1)).toEqual([0]);
  });
});

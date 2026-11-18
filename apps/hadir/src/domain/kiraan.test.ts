import { describe, expect, it } from "vitest";
import { kiraKehadiran, peratus } from "./kiraan";

describe("peratus", () => {
  it("is null when y is 0, whatever x is", () => {
    expect(peratus(0, 0)).toBeNull();
    expect(peratus(3, 0)).toBeNull();
  });

  it("is 100 × x / y, not rounded", () => {
    expect(peratus(0, 4)).toBe(0);
    expect(peratus(4, 4)).toBe(100);
    expect(peratus(1, 4)).toBe(25);
    expect(peratus(1, 3)).toBeCloseTo(33.3333333, 5);
    expect(peratus(1, 3)).not.toBe(33);
  });
});

describe("kiraKehadiran", () => {
  it("counts an empty expected list as 0 / 0 with no percentage", () => {
    expect(kiraKehadiran([], [])).toEqual({
      x: 0,
      y: 0,
      tambahan: 0,
      hadir: 0,
      lewat: 0,
      tidakHadir: 0,
      peratus: null,
    });
  });

  it("keeps extras apart on an empty expected list", () => {
    const k = kiraKehadiran([], [{ penggunaId: "e1", status: "hadir" }]);
    expect(k).toMatchObject({ x: 0, y: 0, tambahan: 1, peratus: null });
  });

  it("counts hadir, lewat and absent among the expected people", () => {
    const k = kiraKehadiran(
      ["a", "b", "c", "d"],
      [
        { penggunaId: "a", status: "hadir" },
        { penggunaId: "b", status: "lewat" },
      ],
    );
    expect(k).toEqual({ x: 2, y: 4, tambahan: 0, hadir: 1, lewat: 1, tidakHadir: 2, peratus: 50 });
  });

  it("does not count extras in x, y, the split or the percentage", () => {
    const tanpa = kiraKehadiran(["a", "b"], [{ penggunaId: "a", status: "hadir" }]);
    const dengan = kiraKehadiran(
      ["a", "b"],
      [
        { penggunaId: "a", status: "hadir" },
        { penggunaId: "x1", status: "hadir" },
        { penggunaId: "x2", status: "lewat" },
      ],
    );
    expect(dengan).toEqual({ ...tanpa, tambahan: 2 });
  });

  it("de-duplicates the expected list and keeps the first row of a person", () => {
    const k = kiraKehadiran(
      ["a", "a", "b"],
      [
        { penggunaId: "a", status: "hadir" },
        { penggunaId: "a", status: "lewat" },
      ],
    );
    expect(k).toMatchObject({ y: 2, x: 1, hadir: 1, lewat: 0, tidakHadir: 1 });
  });

  it("has hadir + lewat + tidakHadir = y when everyone came", () => {
    const k = kiraKehadiran(
      ["a", "b"],
      [
        { penggunaId: "b", status: "lewat" },
        { penggunaId: "a", status: "lewat" },
      ],
    );
    expect(k.hadir + k.lewat + k.tidakHadir).toBe(k.y);
    expect(k.peratus).toBe(100);
  });
});

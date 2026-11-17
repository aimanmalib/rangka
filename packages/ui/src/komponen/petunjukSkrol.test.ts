import { describe, expect, it } from "vitest";
import { perluPetunjuk } from "./petunjukSkrol";

describe("perluPetunjuk", () => {
  it("returns true when scrollWidth exceeds clientWidth by more than 1px", () => {
    expect(perluPetunjuk(400, 300)).toBe(true);
    expect(perluPetunjuk(302, 300)).toBe(true);
  });

  it("returns false when scrollWidth equals clientWidth", () => {
    expect(perluPetunjuk(300, 300)).toBe(false);
  });

  it("returns false when scrollWidth exceeds by exactly 1px", () => {
    expect(perluPetunjuk(301, 300)).toBe(false);
  });
});

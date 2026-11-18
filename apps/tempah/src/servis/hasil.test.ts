import { describe, expect, it } from "vitest";
import { adalahRalatBertindih } from "./hasil";

describe("adalahRalatBertindih", () => {
  it("is true when a nested cause holds the trigger message", () => {
    const e = new Error("Failed query", { cause: new Error("ralat.tempah.bertindih") });
    expect(adalahRalatBertindih(e)).toBe(true);
  });

  it("is false for an unrelated error", () => {
    expect(adalahRalatBertindih(new Error("lain"))).toBe(false);
  });

  it("is false for a non-Error", () => {
    expect(adalahRalatBertindih("ralat.tempah.bertindih")).toBe(false);
    expect(adalahRalatBertindih(undefined)).toBe(false);
  });
});

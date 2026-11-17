import { describe, expect, it } from "vitest";
import en from "../../mesej/en.json" with { type: "json" };
import ms from "../../mesej/ms.json" with { type: "json" };

// Shape only: every key under `komponen` exists in both files with a non-empty string.
// The wording is not asserted.

function ratakan(nilai: unknown, awalan: string, hasil: Map<string, unknown> = new Map()): Map<string, unknown> {
  if (typeof nilai === "object" && nilai !== null && !Array.isArray(nilai)) {
    for (const [k, v] of Object.entries(nilai)) ratakan(v, awalan === "" ? k : `${awalan}.${k}`, hasil);
  } else {
    hasil.set(awalan, nilai);
  }
  return hasil;
}

const dataMs = ratakan((ms as Record<string, unknown>).komponen, "");
const dataEn = ratakan((en as Record<string, unknown>).komponen, "");

describe("mesej komponen", () => {
  it("exists in both message files", () => {
    expect(dataMs.size).toBeGreaterThan(0);
    expect(dataEn.size).toBeGreaterThan(0);
  });

  it("has the same keys in ms.json and en.json", () => {
    expect([...dataMs.keys()].sort()).toEqual([...dataEn.keys()].sort());
  });

  it("has only non-empty strings", () => {
    for (const [fail, data] of [
      ["ms.json", dataMs],
      ["en.json", dataEn],
    ] as const) {
      for (const [kunci, nilai] of data) {
        expect(typeof nilai, `${fail}: komponen.${kunci}`).toBe("string");
        expect((nilai as string).trim(), `${fail}: komponen.${kunci}`).not.toBe("");
      }
    }
  });
});

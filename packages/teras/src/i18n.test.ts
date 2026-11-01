import { describe, expect, it } from "vitest";
import { isLokaliti, lokaliti, lokalitiLalai } from "./i18n";

describe("lokaliti", () => {
  it("mengandungi ms dan en", () => {
    expect(lokaliti).toContain("ms");
    expect(lokaliti).toContain("en");
  });

  it("lokalitiLalai adalah ms", () => {
    expect(lokalitiLalai).toBe("ms");
  });

  it("lokalitiLalai ada dalam senarai lokaliti", () => {
    expect(lokaliti).toContain(lokalitiLalai);
  });
});

describe("isLokaliti", () => {
  it("menerima ms", () => {
    expect(isLokaliti("ms")).toBe(true);
  });

  it("menerima en", () => {
    expect(isLokaliti("en")).toBe(true);
  });

  it("menolak fr", () => {
    expect(isLokaliti("fr")).toBe(false);
  });

  it("menolak string kosong", () => {
    expect(isLokaliti("")).toBe(false);
  });

  it("menolak undefined", () => {
    expect(isLokaliti(undefined)).toBe(false);
  });

  it("menolak null", () => {
    expect(isLokaliti(null)).toBe(false);
  });

  it("menolak nombor", () => {
    expect(isLokaliti(42)).toBe(false);
  });
});

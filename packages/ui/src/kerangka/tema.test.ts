import { describe, expect, it } from "vitest";
import { gayaTema, warnaSah } from "./tema";

describe("warnaSah", () => {
  it.each(["#abc", "#A1B2C3", "#000", "#ffffff"])("accepts %s", (w) => {
    expect(warnaSah(w)).toBe(true);
  });

  it.each(["red", "#12", "#1234567", "#abcd", "#ggg", "url(x)", "#fff;background:red", "#fff\n", " #fff", ""])(
    "rejects %j",
    (w) => {
      expect(warnaSah(w)).toBe(false);
    },
  );
});

describe("gayaTema", () => {
  it("sets --papan for a valid colour", () => {
    expect(gayaTema("#A1B2C3")).toEqual({ "--papan": "#A1B2C3" });
  });

  it.each(["red", "#12", "#1234567", "url(x)", "#fff;background:red", ""])("returns {} for %j", (w) => {
    expect(gayaTema(w)).toEqual({});
  });

  it("returns {} when no colour is given", () => {
    expect(gayaTema(undefined)).toEqual({});
  });
});

import { describe, expect, it } from "vitest";
import { navAktif } from "./navAktif";

const asas = "/o/contoh";

describe("navAktif", () => {
  it("organisation root is active only on the root itself", () => {
    expect(navAktif("/o/contoh", asas, "")).toBe(true);
    expect(navAktif("/o/contoh/", asas, "")).toBe(true);
    expect(navAktif("/o/contoh/tetapan", asas, "")).toBe(false);
  });
  it("other items are active on their path and below it", () => {
    expect(navAktif("/o/contoh/tetapan", asas, "/tetapan")).toBe(true);
    expect(navAktif("/o/contoh/tetapan/lanjut", asas, "/tetapan")).toBe(true);
  });
  it("does not match a sibling that only shares a prefix, or another organisation", () => {
    expect(navAktif("/o/contoh/tetapanlain", asas, "/tetapan")).toBe(false);
    expect(navAktif("/o/lain/tetapan", asas, "/tetapan")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { adalahRalatSibuk, gagal, teksRalat } from "./hasil";

function denganKod(mesej: string, kod: string, cause?: unknown): Error {
  return Object.assign(new Error(mesej, { cause }), { code: kod });
}

describe("gagal", () => {
  it("omits param when undefined", () => {
    const g = gagal("ralat.x");
    expect(g).toEqual({ ok: false, ralat: "ralat.x" });
    expect("param" in g).toBe(false);
  });

  it("keeps param when given", () => {
    expect(gagal("ralat.x", { had: 3 })).toEqual({ ok: false, ralat: "ralat.x", param: { had: 3 } });
  });
});

describe("teksRalat", () => {
  it("walks the cause chain and includes string codes", () => {
    const dalam = denganKod("dalam", "KOD_DALAM");
    const luar = new Error("luar", { cause: dalam });
    expect(teksRalat(luar)).toBe("luar | dalam | KOD_DALAM");
  });

  it("ignores a non-string code", () => {
    const e = Object.assign(new Error("a"), { code: 5 });
    expect(teksRalat(e)).toBe("a");
  });

  it("stops on a cycle", () => {
    const a = new Error("a");
    const b = new Error("b", { cause: a });
    a.cause = b;
    expect(teksRalat(a)).toBe("a | b");
  });

  it("returns an empty string for a non-Error", () => {
    expect(teksRalat("teks")).toBe("");
    expect(teksRalat(null)).toBe("");
  });
});

describe("adalahRalatSibuk", () => {
  it("is true for SQLITE_BUSY as a nested cause code", () => {
    const e = new Error("Failed query", { cause: denganKod("x", "SQLITE_BUSY") });
    expect(adalahRalatSibuk(e)).toBe(true);
  });

  it("is true for 'database is locked'", () => {
    expect(adalahRalatSibuk(new Error("database is locked"))).toBe(true);
  });

  it("is false otherwise", () => {
    expect(adalahRalatSibuk(new Error("lain"))).toBe(false);
    expect(adalahRalatSibuk(denganKod("lain", "SQLITE_CONSTRAINT"))).toBe(false);
    expect(adalahRalatSibuk("SQLITE_BUSY")).toBe(false);
  });
});

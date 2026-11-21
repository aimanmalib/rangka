import { describe, expect, it } from "vitest";
import { adalahKekunciXRay, type PeristiwaKekunci } from "./kekunci";

const e = (tambah: Partial<PeristiwaKekunci> = {}): PeristiwaKekunci => ({
  key: "x",
  target: { tagName: "BODY" },
  ...tambah,
});

describe("adalahKekunciXRay", () => {
  it("accepts x and X", () => {
    expect(adalahKekunciXRay(e({ key: "x" }))).toBe(true);
    expect(adalahKekunciXRay(e({ key: "X" }))).toBe(true);
  });

  it("ignores other keys", () => {
    for (const key of ["y", "Escape", "Enter", " ", "xx"]) expect(adalahKekunciXRay(e({ key }))).toBe(false);
  });

  it("ignores Ctrl, Meta and Alt combinations", () => {
    expect(adalahKekunciXRay(e({ ctrlKey: true }))).toBe(false);
    expect(adalahKekunciXRay(e({ metaKey: true }))).toBe(false);
    expect(adalahKekunciXRay(e({ altKey: true }))).toBe(false);
  });

  it.each(["input", "INPUT", "textarea", "select"])("ignores focus in %s", (tagName) => {
    expect(adalahKekunciXRay(e({ target: { tagName } }))).toBe(false);
  });

  it("ignores focus in a contenteditable element", () => {
    expect(adalahKekunciXRay(e({ target: { tagName: "DIV", isContentEditable: true } }))).toBe(false);
  });

  it("works on a button, a link, the body and with no target", () => {
    for (const tagName of ["BUTTON", "A", "BODY"]) expect(adalahKekunciXRay(e({ target: { tagName } }))).toBe(true);
    expect(adalahKekunciXRay(e({ target: null }))).toBe(true);
  });

  it("ignores auto-repeat so holding the key does not flicker", () => {
    expect(adalahKekunciXRay(e({ repeat: true }))).toBe(false);
  });
});

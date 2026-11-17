import { describe, expect, it } from "vitest";
import { atributMedan } from "./atributMedan";

describe("atributMedan", () => {
  it("returns only the id when nothing is set", () => {
    expect(atributMedan("a", {})).toEqual({ id: "a" });
    expect(atributMedan("a")).toEqual({ id: "a" });
  });

  it("describes by the hint when only a hint is given", () => {
    expect(atributMedan("a", { petunjuk: "P" })).toEqual({ id: "a", "aria-describedby": "a-petunjuk" });
  });

  it("describes by the error and marks invalid when only an error is given", () => {
    expect(atributMedan("a", { ralat: "R" })).toEqual({ id: "a", "aria-describedby": "a-ralat", "aria-invalid": true });
  });

  it("lists the hint id before the error id when both are given", () => {
    const a = atributMedan("a", { petunjuk: "P", ralat: "R" });
    expect(a["aria-describedby"]).toBe("a-petunjuk a-ralat");
    expect(a["aria-invalid"]).toBe(true);
  });

  it("treats empty strings as absent", () => {
    expect(atributMedan("a", { petunjuk: "", ralat: "" })).toEqual({ id: "a" });
  });

  it("sets required only when wajib is true", () => {
    expect(atributMedan("a", { wajib: true })).toEqual({ id: "a", required: true });
    expect(atributMedan("a", { wajib: false })).toEqual({ id: "a" });
  });
});

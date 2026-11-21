// Tests of the sign-up switch reader (demo R6, R8). The default is read from the defaults file, never asserted as a number.

import { describe, expect, it } from "vitest";
import { daftarAwamDari } from "./daftarAwam";
import { tetapanDemoLalai } from "./tetapan";

describe("daftarAwamDari", () => {
  it("follows the defaults file when there is no konfig, and does not need the demo secret", () => {
    expect(daftarAwamDari()()).toBe(tetapanDemoLalai.daftarAwam);
  });

  it("lets the konfig override it either way", () => {
    for (const nilai of [true, false]) {
      expect(daftarAwamDari({ tetapan: { tetapanDemo: { daftarAwam: nilai } } })()).toBe(nilai);
    }
  });

  it("is unchanged when the demo is switched off", () => {
    const konfig = { tetapan: { tetapanDemo: { hidup: false, daftarAwam: true } } };
    expect(daftarAwamDari(konfig)()).toBe(true);
  });

  it("fails loudly on an invalid override", () => {
    expect(() => daftarAwamDari({ tetapan: { tetapanDemo: { daftarAwam: "ya" } } })).toThrow(/daftarAwam/);
  });
});

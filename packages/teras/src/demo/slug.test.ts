// Tests of the demo tenant slug (demo R1). The random source is injected.

import { describe, expect, it } from "vitest";
import { slugSah } from "../peranan";
import { base32, panjangBase32, slugDemo } from "./slug";

const bait = (teks: string) => new TextEncoder().encode(teks);
const dari = (b: Uint8Array) => (n: number) => b.slice(0, n);

describe("base32", () => {
  // RFC 4648 section 10 test vectors, lowercased and without padding.
  it.each([
    ["", ""],
    ["f", "my"],
    ["fo", "mzxq"],
    ["foo", "mzxw6"],
    ["foob", "mzxw6yq"],
    ["fooba", "mzxw6ytb"],
    ["foobar", "mzxw6ytboi"],
  ])("encodes %j as %j", (masuk, jangka) => {
    expect(base32(bait(masuk))).toBe(jangka);
  });

  it("uses only a-z and 2-7, and its length follows panjangBase32", () => {
    const semua = Uint8Array.from({ length: 256 }, (_, i) => i);
    for (const n of [1, 2, 3, 4, 5, 9, 10, 11, 16, 255]) {
      const teks = base32(semua.slice(0, n));
      expect(teks).toMatch(/^[a-z2-7]+$/);
      expect(teks).toHaveLength(panjangBase32(n));
    }
  });
});

describe("slugDemo", () => {
  it("is the prefix plus the base32 text of the bytes the source returned", () => {
    expect(slugDemo("demo-", 3, dari(bait("foobar")))).toBe("demo-mzxw6");
  });

  it("asks the source for exactly the requested number of bytes", () => {
    const diminta: number[] = [];
    slugDemo("demo-", 10, (n) => {
      diminta.push(n);
      return new Uint8Array(n);
    });
    expect(diminta).toEqual([10]);
  });

  it("passes slugSah for all-zero and all-ones bytes (no padding, no uppercase)", () => {
    for (const nilai of [0, 255]) {
      const slug = slugDemo("demo-", 10, (n) => new Uint8Array(n).fill(nilai));
      expect(slugSah(slug)).toBe(true);
      expect(slug).toHaveLength("demo-".length + panjangBase32(10));
    }
  });

  it("refuses a byte count that is not a positive whole number", () => {
    for (const salah of [0, -1, 1.5, Number.NaN]) {
      expect(() => slugDemo("demo-", salah, dari(bait("abcdefghij")))).toThrow(RangeError);
    }
  });

  it("refuses a source that returns the wrong number of bytes", () => {
    expect(() => slugDemo("demo-", 10, () => new Uint8Array(3))).toThrow(RangeError);
  });

  it("refuses a result that is not a valid slug, without printing it", () => {
    const tidakSah = [
      ["-demo", 10],
      ["Demo-", 10],
      ["demo_", 10],
      ["demo-".repeat(8), 10], // longer than the slug maximum
    ] as const;
    for (const [awalan, n] of tidakSah) {
      expect(() => slugDemo(awalan, n, (k) => new Uint8Array(k).fill(7))).toThrow(RangeError);
    }
    try {
      slugDemo("Demo-", 10, (k) => new Uint8Array(k).fill(7));
    } catch (ralat) {
      expect((ralat as Error).message).not.toMatch(/demo/i);
    }
  });
});

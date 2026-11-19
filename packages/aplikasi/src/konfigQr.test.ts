import { describe, expect, it } from "vitest";
import { muatTetapanQr } from "./konfigQr";

describe("muatTetapanQr", () => {
  const sah = { ecc: "M", zonSenyap: 4 };

  it("accepts every error correction level", () => {
    for (const ecc of ["L", "M", "Q", "H"]) expect(muatTetapanQr({ ...sah, ecc }).ecc).toBe(ecc);
  });

  it.each([
    ["a missing block", undefined, /tetapan\.qr/],
    ["an unknown level", { ...sah, ecc: "X" }, /ecc/],
    ["a lower-case level", { ...sah, ecc: "m" }, /ecc/],
    ["a quiet zone under 4", { ...sah, zonSenyap: 3 }, /zonSenyap/],
    ["a huge quiet zone", { ...sah, zonSenyap: 99 }, /zonSenyap/],
    ["a fractional quiet zone", { ...sah, zonSenyap: 4.5 }, /zonSenyap/],
    ["a string quiet zone", { ...sah, zonSenyap: "4" }, /zonSenyap/],
    ["a missing level", { zonSenyap: 4 }, /ecc/],
  ])("rejects %s", (_nama, nilai, corak) => {
    expect(() => muatTetapanQr(nilai)).toThrow(corak);
  });
});

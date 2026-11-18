import { describe, expect, it } from "vitest";
import { muatTetapanAuth } from "./konfigAuth";

describe("muatTetapanAuth", () => {
  it("rejects a missing block or a missing key", () => {
    expect(() => muatTetapanAuth(undefined)).toThrow(/tetapan\.auth/);
    expect(() => muatTetapanAuth({})).toThrow(/urlAsasLalai/);
  });

  it.each(["", "localhost:3000", "ftp://host", "not a url", "http://localhost:3000/jalan", "http://", 42, null])(
    "rejects %j",
    (nilai) => {
      expect(() => muatTetapanAuth({ urlAsasLalai: nilai })).toThrow(/urlAsasLalai/);
    },
  );

  it.each(["http://localhost:3000", "https://aplikasi.contoh.invalid"])("accepts %s", (nilai) => {
    expect(muatTetapanAuth({ urlAsasLalai: nilai }).urlAsasLalai).toBe(nilai);
  });
});

import { describe, expect, it } from "vitest";
import { asalHttp } from "./url";

describe("asalHttp", () => {
  it("returns the origin of an https base", () => {
    expect(asalHttp("https://contoh.invalid")).toBe("https://contoh.invalid");
  });

  it("keeps a port and drops path, query, fragment and trailing slash", () => {
    expect(asalHttp("http://localhost:3102/")).toBe("http://localhost:3102");
    expect(asalHttp("https://contoh.invalid/a/b/?x=1#f")).toBe("https://contoh.invalid");
  });

  it("drops credentials", () => {
    expect(asalHttp("https://pengguna:rahsia@contoh.invalid/")).toBe("https://contoh.invalid");
  });

  it.each(["", "bukan url", "ftp://contoh.invalid", "javascript:alert(1)", "/o/abc"])("throws on %j", (nilai) => {
    expect(() => asalHttp(nilai)).toThrow();
  });
});

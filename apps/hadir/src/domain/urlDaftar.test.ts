import { describe, expect, it } from "vitest";
import { urlDaftarMasuk } from "./urlDaftar";

describe("urlDaftarMasuk", () => {
  it("builds <origin>/o/<slug>/hadir/<id>", () => {
    expect(urlDaftarMasuk("https://hadir.contoh.invalid", "sk-contoh", "s1")).toBe(
      "https://hadir.contoh.invalid/o/sk-contoh/hadir/s1",
    );
  });

  it("keeps a port and drops a trailing slash, a path, a query and a fragment of the base", () => {
    expect(urlDaftarMasuk("http://localhost:3102/", "abc", "s1")).toBe("http://localhost:3102/o/abc/hadir/s1");
    expect(urlDaftarMasuk("https://contoh.invalid/app/ms/?x=1#f", "abc", "s1")).toBe(
      "https://contoh.invalid/o/abc/hadir/s1",
    );
  });

  it("percent-encodes slug and id", () => {
    const url = urlDaftarMasuk("https://contoh.invalid", "a b/c", "id?x=1#y&z");
    expect(url).toBe("https://contoh.invalid/o/a%20b%2Fc/hadir/id%3Fx%3D1%23y%26z");
    const u = new URL(url);
    expect(u.search).toBe("");
    expect(u.hash).toBe("");
  });

  it("has no locale prefix", () => {
    expect(new URL(urlDaftarMasuk("https://contoh.invalid", "abc", "s1")).pathname.startsWith("/o/")).toBe(true);
  });

  it("throws on a base that is not http(s)", () => {
    for (const asas of ["", "bukan url", "ftp://contoh.invalid", "javascript:alert(1)"]) {
      expect(() => urlDaftarMasuk(asas, "abc", "s1")).toThrow();
    }
  });

  it("throws on an empty or dot-segment slug or id", () => {
    for (const [slug, id] of [
      ["", "s1"],
      ["abc", ""],
      [".", "s1"],
      ["abc", ".."],
    ] as const) {
      expect(() => urlDaftarMasuk("https://contoh.invalid", slug, id)).toThrow();
    }
  });
});

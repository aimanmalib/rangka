import { describe, expect, it } from "vitest";
import { type KonfigLaman, lokalitiLalaiLaman, pengepalaLaman } from "./konfigLaman";

// Fixture sendiri; bukan nilai konfig pemilik.
// Own fixture; not the owner's config values.
function fixture(ubah: { lalai?: string; noindex?: boolean; cache?: string } = {}): KonfigLaman {
  return {
    audit: { had: 5 },
    lokaliti: { lalai: ubah.lalai ?? "ms" },
    pengepala: { noindex: ubah.noindex ?? false, cacheHtml: ubah.cache ?? "x-cache-fixture" },
  };
}

describe("lokalitiLalaiLaman", () => {
  it("returns a supported locale", () => {
    expect(lokalitiLalaiLaman(fixture({ lalai: "en" }))).toBe("en");
  });
  it("throws on an unsupported locale", () => {
    expect(() => lokalitiLalaiLaman(fixture({ lalai: "fr" }))).toThrow(/lokaliti\.lalai/);
  });
});

describe("pengepalaLaman", () => {
  it("omits X-Robots-Tag when noindex is false", () => {
    const r = pengepalaLaman(fixture({ noindex: false }));
    expect(r.some((x) => x.headers.some((h) => h.key === "X-Robots-Tag"))).toBe(false);
  });
  it("adds X-Robots-Tag for all paths when noindex is true", () => {
    const r = pengepalaLaman(fixture({ noindex: true }));
    const rule = r.find((x) => x.headers.some((h) => h.key === "X-Robots-Tag"));
    expect(rule?.source).toBe("/:path*");
    expect(rule?.headers[0]?.value).toBe("noindex, nofollow");
  });
  it("always sets Cache-Control from config on the HTML rule", () => {
    const r = pengepalaLaman(fixture({ cache: "x-cache-fixture" }));
    const rule = r.find((x) => x.headers.some((h) => h.key === "Cache-Control"));
    expect(rule?.headers[0]?.value).toBe("x-cache-fixture");
  });
  it("HTML rule matches pages but not assets or api", () => {
    const r = pengepalaLaman(fixture());
    const rule = r.find((x) => x.headers.some((h) => h.key === "Cache-Control"));
    const re = new RegExp("^" + (rule?.source ?? "") + "$");
    for (const p of ["/", "/en", "/ms/o/demo/tetapan"]) expect(re.test(p)).toBe(true);
    for (const p of ["/_next/static/chunks/a.js", "/favicon.ico", "/api/auth/session"]) {
      expect(re.test(p)).toBe(false);
    }
  });
});

// packages/aplikasi/src/masuk/sasaran.test.ts
import { describe, expect, it } from "vitest";
import { sasaranSelamat } from "./sasaran";

describe("sasaranSelamat", () => {
  it("honours a same-site path", () => {
    expect(sasaranSelamat("/ms/o/contoh/tetapan", "ms")).toBe("/ms/o/contoh/tetapan");
  });
  it("falls back to the locale home when empty or relative", () => {
    expect(sasaranSelamat(null, "en")).toBe("/en");
    expect(sasaranSelamat("tetapan", "ms")).toBe("/ms");
  });
  it("refuses protocol-relative and absolute URLs (open redirect)", () => {
    expect(sasaranSelamat("//jahat.test/x", "ms")).toBe("/ms");
    expect(sasaranSelamat("/\\jahat.test", "ms")).toBe("/ms");
    expect(sasaranSelamat("https://jahat.test", "ms")).toBe("/ms");
  });
});

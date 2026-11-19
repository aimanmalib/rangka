import { NextRequest } from "next/server";
import { defineRouting } from "next-intl/routing";
import { describe, expect, it } from "vitest";
import { kepalaLaluan } from "./keputusanLayout";
import { denganKepalaLaluan, proxyAplikasi } from "./proxy";

const routing = defineRouting({ locales: ["ms", "en"], defaultLocale: "ms", localePrefix: "always" });

describe("denganKepalaLaluan", () => {
  it("sets the header from the path and the query", () => {
    const r = denganKepalaLaluan(new NextRequest("http://localhost/ms/o/contoh/saya?a=1&b=dua"));
    expect(r.headers.get(kepalaLaluan)).toBe("/ms/o/contoh/saya?a=1&b=dua");
  });

  it("sets the path alone when there is no query", () => {
    const r = denganKepalaLaluan(new NextRequest("http://localhost/en/masuk"));
    expect(r.headers.get(kepalaLaluan)).toBe("/en/masuk");
  });

  it("overwrites a value sent by the client", () => {
    const r = denganKepalaLaluan(
      new NextRequest("http://localhost/ms/o/contoh", { headers: { [kepalaLaluan]: "/ms/o/lain" } }),
    );
    expect(r.headers.get(kepalaLaluan)).toBe("/ms/o/contoh");
  });

  it("keeps the other headers", () => {
    const r = denganKepalaLaluan(new NextRequest("http://localhost/ms", { headers: { "x-lain": "1" } }));
    expect(r.headers.get("x-lain")).toBe("1");
  });
});

describe("proxyAplikasi", () => {
  it("passes the overwritten header on to the page, after next-intl ran", async () => {
    const proxy = proxyAplikasi(routing);
    const res = await proxy(
      new NextRequest("http://localhost/ms/o/contoh/saya?x=1", { headers: { [kepalaLaluan]: "/palsu" } }),
    );
    // next-intl forwards the request headers to the page as `x-middleware-request-<name>`.
    expect(res.headers.get(`x-middleware-request-${kepalaLaluan}`)).toBe("/ms/o/contoh/saya?x=1");
  });

  it("still redirects a path without a locale", async () => {
    const proxy = proxyAplikasi(routing);
    const res = await proxy(new NextRequest("http://localhost/"));
    expect(res.headers.get("location")).toContain("/ms");
  });
});

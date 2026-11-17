// Tests for the auth block of konfig.json: a missing or malformed base URL must fail loudly,
// and the shipped default must point at this app's dev port (package.json).

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { muatTetapanAuth, tetapanAuth } from "./konfig";

describe("muatTetapanAuth", () => {
  it("rejects a missing block or a missing key", () => {
    expect(() => muatTetapanAuth(undefined)).toThrow(/tetapan\.auth/);
    expect(() => muatTetapanAuth({})).toThrow(/urlAsasLalai/);
  });

  it.each(["", "localhost:3101", "ftp://host", "not a url", "http://localhost:3101/jalan", "http://", 42, null])(
    "rejects %j",
    (nilai) => {
      expect(() => muatTetapanAuth({ urlAsasLalai: nilai })).toThrow(/urlAsasLalai/);
    },
  );

  it.each(["http://localhost:3101", "https://tempah.contoh.invalid"])("accepts %s", (nilai) => {
    expect(muatTetapanAuth({ urlAsasLalai: nilai }).urlAsasLalai).toBe(nilai);
  });
});

describe("konfig.json", () => {
  it("default auth URL uses the port of the dev script", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      scripts: { dev: string };
    };
    const port = /-p (\d+)/.exec(pkg.scripts.dev)?.[1];
    expect(port).toBeDefined();
    expect(new URL(tetapanAuth.urlAsasLalai).port).toBe(port);
  });
});

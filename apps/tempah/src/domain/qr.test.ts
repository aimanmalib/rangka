// R14: worked examples for the QR URL, and a round trip of real URLs through an independent decoder (jsqr).
// The matrix and SVG tests live with the code in packages/teras/src/qr.test.ts.

import { arasEcc } from "@rangka/teras";
import { nyahkodQr } from "@rangka/teras/ujian/qr";
import { describe, expect, it } from "vitest";
import { urlQrSumber } from "./qr";

const asas = "https://tempah.contoh.invalid";
const slugContoh = "sk-cempaka-biru";
const idContoh = "3f8e2c1a-9b4d-4c6e-8a7f-1d2e3f4a5b6c";
/** Longest slug the core schema allows (3 to 40 characters). */
const slugPanjang = `${"a".repeat(19)}-${"b".repeat(20)}`;

describe("urlQrSumber", () => {
  it("builds the day view of the sumber without a locale", () => {
    expect(urlQrSumber(asas, slugContoh, idContoh)).toBe(`${asas}/o/${slugContoh}?sumber=${idContoh}`);
  });

  it("does not produce // for a trailing slash", () => {
    expect(urlQrSumber(`${asas}/`, slugContoh, idContoh)).toBe(`${asas}/o/${slugContoh}?sumber=${idContoh}`);
  });

  it("keeps the port of a development origin", () => {
    expect(urlQrSumber("http://localhost:3101", "abc", "x1")).toBe("http://localhost:3101/o/abc?sumber=x1");
  });

  it("encodes characters in the id", () => {
    expect(urlQrSumber(asas, "abc", "a b&c=d#e")).toBe(`${asas}/o/abc?sumber=a%20b%26c%3Dd%23e`);
  });

  it("encodes the slug as one path segment", () => {
    expect(urlQrSumber(asas, "a/b", "x")).toBe(`${asas}/o/a%2Fb?sumber=x`);
  });

  it.each(["ftp://tempah.contoh.invalid", "javascript:alert(1)", "tempah.contoh.invalid", ""])(
    "refuses %j as base URL",
    (nilai) => {
      expect(() => urlQrSumber(nilai, "abc", "x")).toThrow();
    },
  );
});

// jsqr is a slow pure-JS decoder; a loaded CI machine needs more than the default 5 s for one image.
describe("decode round trip (jsqr)", { timeout: 60_000 }, () => {
  it("reads back a real slug and uuid", () => {
    const url = urlQrSumber(asas, slugContoh, idContoh);
    expect(nyahkodQr(url, "M")).toBe(url);
  });

  it("reads back the longest URL the app can produce", () => {
    const url = urlQrSumber("https://tempah-rangka.contoh.invalid", slugPanjang, idContoh);
    expect(nyahkodQr(url, "M")).toBe(url);
  });

  it.each(arasEcc)("reads back at error correction level %s", (ecc) => {
    const url = urlQrSumber(asas, slugPanjang, idContoh);
    expect(nyahkodQr(url, ecc)).toBe(url);
  });
});

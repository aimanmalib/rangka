// R14: worked examples for the QR URL and the SVG, and a round trip through an independent decoder (jsqr).

import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { type ArasEcc, arasEcc, matriksQr, svgQr, urlQrSumber } from "./qr";

const asas = "https://tempah.contoh.invalid";
const slugContoh = "sk-cempaka-biru";
const idContoh = "3f8e2c1a-9b4d-4c6e-8a7f-1d2e3f4a5b6c";
/** Longest slug the core schema allows (3 to 40 characters). */
const slugPanjang = `${"a".repeat(19)}-${"b".repeat(20)}`;

/** Draw the matrix as RGBA: dark modules black, everything else (quiet zone included) white. */
function lukisRgba(teks: string, ecc: ArasEcc, zon: number, piksel: number) {
  const { data, size } = matriksQr(teks, ecc);
  const sisi = (size + 2 * zon) * piksel;
  const rgba = new Uint8ClampedArray(sisi * sisi * 4).fill(255);
  for (let y = 0; y < sisi; y++) {
    for (let x = 0; x < sisi; x++) {
      const mx = Math.floor(x / piksel) - zon;
      const my = Math.floor(y / piksel) - zon;
      if (data[my]?.[mx] === true) {
        const i = (y * sisi + x) * 4;
        rgba[i] = 0;
        rgba[i + 1] = 0;
        rgba[i + 2] = 0;
      }
    }
  }
  return { rgba, sisi };
}

function nyahkod(teks: string, ecc: ArasEcc): string | undefined {
  const { rgba, sisi } = lukisRgba(teks, ecc, 4, 4);
  return jsQR(rgba, sisi, sisi)?.data;
}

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

describe("svgQr", () => {
  const pilihan = { ecc: "M", zonSenyap: 4, label: 'Kod "QR" <bilik>' } as const;

  it("has a viewBox with the quiet zone, a white background and one path of currentColor", () => {
    const { size } = matriksQr("https://x.invalid", "M");
    const svg = svgQr("https://x.invalid", pilihan);
    const sisi = size + 8;
    expect(svg).toContain(`viewBox="-4 -4 ${sisi} ${sisi}"`);
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg).toContain('role="img"');
    expect(svg.match(/<path /g)).toHaveLength(1);
    expect(svg).toContain('fill="currentColor"');
    expect(svg).toContain('fill="white"');
    expect(svg).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("escapes the label", () => {
    const svg = svgQr("https://x.invalid", pilihan);
    expect(svg).toContain('aria-label="Kod &quot;QR&quot; &lt;bilik&gt;"');
  });

  it("follows the quiet zone setting", () => {
    const { size } = matriksQr("abc", "L");
    expect(svgQr("abc", { ecc: "L", zonSenyap: 6, label: "x" })).toContain(`viewBox="-6 -6 ${size + 12} ${size + 12}"`);
  });
});

// jsqr is a slow pure-JS decoder; a loaded CI machine needs more than the default 5 s for one image.
describe("decode round trip (jsqr)", { timeout: 60_000 }, () => {
  it("reads back a real slug and uuid", () => {
    const url = urlQrSumber(asas, slugContoh, idContoh);
    expect(nyahkod(url, "M")).toBe(url);
  });

  it("reads back the longest URL the app can produce", () => {
    const url = urlQrSumber("https://tempah-rangka.contoh.invalid", slugPanjang, idContoh);
    expect(nyahkod(url, "M")).toBe(url);
  });

  it.each(arasEcc)("reads back at error correction level %s", (ecc) => {
    const url = urlQrSumber(asas, slugPanjang, idContoh);
    expect(nyahkod(url, ecc)).toBe(url);
  });
});

import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  akar,
  aplikasiKad,
  bacaToken,
  bahanKad,
  bungkus,
  bungkusKad,
  kadSvg,
  lepasXml,
  lokalKad,
  periksaPng,
} from "./kad-og.mjs";

const cssContoh = `
/** a comment mentioning --papan without a value */
:root {
  --kapur: #F3F5F2;
  --papan : #1F3A33;
  --dakwat: #14202B;
  --pensel: #F2B705;
  --garis: #C9D3CE;
}`;

const token = bacaToken(cssContoh);

describe("bacaToken", () => {
  it("reads the four colours the card needs", () => {
    expect(token).toEqual({ papan: "#1F3A33", kapur: "#F3F5F2", pensel: "#F2B705", garis: "#C9D3CE" });
  });

  it("throws and names a missing token", () => {
    expect(() => bacaToken(":root { --papan: #000000; }")).toThrow(/--kapur/);
  });
});

describe("bungkus", () => {
  it("never returns more than the line limit and cuts with an ellipsis", () => {
    const baris = bungkus("satu dua tiga empat lima enam tujuh lapan sembilan sepuluh", 10, 3);
    expect(baris).toHaveLength(3);
    expect(baris.every((b) => b.length <= 10)).toBe(true);
    expect(baris[2]?.endsWith("…")).toBe(true);
  });

  it("keeps a short text as is", () => {
    expect(bungkus("a b c", 20)).toEqual(["a b c"]);
  });
});

describe("card sentence", () => {
  for (const app of aplikasiKad) {
    for (const lokal of lokalKad) {
      it(`${app}/${lokal}: kadOg wraps into at most 3 lines with nothing cut`, async () => {
        const { meta, keterangan } = await bahanKad(app, lokal);
        expect(keterangan.length).toBeGreaterThan(0);
        const { lebar, tinggi } = meta.kadOg;
        const baris = bungkusKad(keterangan, lebar, tinggi);
        expect(baris.length).toBeLessThanOrEqual(3);
        expect(baris.some((b) => b.includes("…"))).toBe(false);
        expect(baris.join(" ")).toBe(keterangan.split(/\s+/).filter(Boolean).join(" "));
      });
    }
  }
});

describe("kadSvg", () => {
  const ikonSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect fill="#123456" width="8" height="8"/></svg>';
  const svg = kadSvg({
    lebar: 1200,
    tinggi: 630,
    token,
    ikonSvg,
    nama: 'A<&"B',
    keterangan: 'x < y & "z"',
    hos: 'h<&".example',
  });

  it("escapes text", () => {
    expect(svg).toContain("A&lt;&amp;&quot;B");
    expect(svg).toContain("x &lt; y &amp; &quot;z&quot;");
    expect(svg).toContain("h&lt;&amp;&quot;.example");
    expect(svg).not.toContain('A<&"B');
  });

  it("carries the size and only token colours", () => {
    expect(svg).toContain('width="1200"');
    expect(svg).toContain('height="630"');
    const dibenarkan = new Set(Object.values(token).map((v) => v.toLowerCase()));
    const ditemui = (svg.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).map((v) => v.toLowerCase());
    expect(ditemui.length).toBeGreaterThan(0);
    expect(ditemui.every((v) => dibenarkan.has(v))).toBe(true);
  });

  it("wraps the description to at most three lines at any card width", () => {
    const panjang = Array.from({ length: 80 }, (_, i) => `perkataan${i}`).join(" ");
    for (const lebar of [600, 1200, 2400]) {
      const hasil = kadSvg({ lebar, tinggi: 630, token, ikonSvg, nama: "N", keterangan: panjang, hos: "h" });
      expect(hasil.match(/<tspan /g)?.length).toBeLessThanOrEqual(3);
    }
  });
});

describe("lepasXml", () => {
  it("escapes the five XML characters", () => {
    expect(lepasXml(`<>&"'`)).toBe("&lt;&gt;&amp;&quot;&apos;");
  });
});

describe("periksaPng", () => {
  function kepalaPng(lebar, tinggi) {
    const b = Buffer.alloc(24);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
    b.writeUInt32BE(13, 8);
    b.write("IHDR", 12, "latin1");
    b.writeUInt32BE(lebar, 16);
    b.writeUInt32BE(tinggi, 20);
    return b;
  }

  it("reads width and height from the IHDR chunk", () => {
    expect(periksaPng(kepalaPng(1200, 630))).toEqual({ lebar: 1200, tinggi: 630 });
  });

  it("rejects a buffer that is not a PNG", () => {
    expect(() => periksaPng(Buffer.from("not a png at all, just text"))).toThrow(/not a PNG/);
  });
});

describe("committed cards", () => {
  for (const app of aplikasiKad) {
    for (const lokal of lokalKad) {
      const fail = path.join(akar, "apps", app, "public", "og", `${lokal}.png`);
      it.skipIf(!existsSync(fail))(`${app}/${lokal}.png matches kadOg of its konfig.json`, async () => {
        const { meta } = await bahanKad(app, lokal);
        const dimensi = periksaPng(await readFile(fail));
        expect(dimensi).toEqual({ lebar: meta.kadOg.lebar, tinggi: meta.kadOg.tinggi });
        expect((await stat(fail)).size).toBeLessThanOrEqual(meta.kadOg.bajetKb * 1024);
      });
    }
  }
});

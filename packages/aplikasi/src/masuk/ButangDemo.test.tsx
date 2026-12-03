// Render tests of the demo block on the sign-in form. The real teras messages (ms and en) feed a real provider, so the
// text asserted is whatever the message files say for the key, never a sentence copied into this file.

import en from "@rangka/teras/mesej/en.json" with { type: "json" };
import ms from "@rangka/teras/mesej/ms.json" with { type: "json" };
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ query: "" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(m.query),
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
}));

import BorangMasuk from "./BorangMasuk";
import ButangDemo from "./ButangDemo";

const mesej = { ms, en } as const;
type Lokal = keyof typeof mesej;
const lokal: readonly Lokal[] = ["ms", "en"];
const butang = [
  { kunci: "admin", label: "demo.cubaAdmin" },
  { kunci: "guru", label: "demo.cubaGuru" },
] as const;
const umurJam = 6;
const tetingkapMinit = 17; // fixture value handed to the form, as propsDemo would from the settings
const laluan = "/api/demo/mula";

function esc(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}

function render(l: Lokal, query: string, dengan = true): string {
  m.query = query;
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={l} messages={mesej[l]}>
      <BorangMasuk locale={l} demo={dengan ? { butang, umurJam, tetingkapMinit } : undefined} />
    </NextIntlClientProvider>,
  );
}

const terjemah = (l: Lokal) => createTranslator({ locale: l, messages: mesej[l] });

beforeEach(() => {
  m.query = "";
});

describe("BorangMasuk without the demo prop", () => {
  it.each(lokal)("renders no demo block (%s)", (l) => {
    const html = render(l, "demo=1", false);
    expect(html).not.toContain(laluan);
    expect(html).toContain('type="password"');
    expect(html).not.toContain('role="alert"');
  });
});

describe("BorangMasuk with the demo prop", () => {
  it.each(lokal)("renders one post form per button with hidden fields (%s)", (l) => {
    const html = render(l, "");
    const borang = html.match(/<form\b[^>]*>/g) ?? [];
    const demo = borang.filter((f) => f.includes(`action="${laluan}"`));
    expect(demo).toHaveLength(butang.length);
    for (const f of demo) expect(f).toContain('method="post"');
    for (const b of butang) {
      expect(html).toContain(`name="butang" value="${b.kunci}"`);
      expect(html).toContain(esc(terjemah(l)(b.label as "demo.cubaAdmin")));
    }
    expect(html.match(/name="lokal" value="[a-z]+"/g)).toHaveLength(butang.length);
    expect(html).toContain(`name="lokal" value="${l}"`);
  });

  it.each(lokal)("gives the demo submit buttons no name attribute (%s)", (l) => {
    const html = render(l, "");
    const seksyen = html.slice(html.indexOf("<section"), html.indexOf("</section>"));
    const tombol = seksyen.match(/<button\b[^>]*>/g) ?? [];
    expect(tombol).toHaveLength(butang.length);
    for (const b of tombol) {
      expect(b).toContain('type="submit"');
      expect(b).not.toMatch(/\sname=/);
    }
  });

  it.each(lokal)("never nests a form: the demo forms sit outside the password form (%s)", (l) => {
    for (const q of ["", "demo=1"]) {
      const html = render(l, q);
      const buka = [...html.matchAll(/<form\b/g)].length;
      const tutup = [...html.matchAll(/<\/form>/g)].length;
      expect(buka).toBe(tutup);
      expect(buka).toBe(butang.length + 1);
      // Walk the tags: depth must never exceed 1.
      let dalam = 0;
      for (const [tag] of html.matchAll(/<form\b|<\/form>/g)) {
        dalam += tag === "</form>" ? -1 : 1;
        expect(dalam).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each(lokal)("shows the lifetime in the explanation (%s)", (l) => {
    const html = render(l, "");
    expect(html).toContain(esc(terjemah(l)("demo.terangan", { jam: umurJam })));
  });

  it.each(lokal)("puts the block above the password form with ?demo=1 (%s)", (l) => {
    const html = render(l, "demo=1");
    expect(html.indexOf(laluan)).toBeGreaterThan(-1);
    expect(html.indexOf(laluan)).toBeLessThan(html.indexOf('type="password"'));
  });

  it.each(lokal)("puts the block above the password form without ?demo=1 too (%s)", (l) => {
    const html = render(l, "");
    expect(html.indexOf(laluan)).toBeLessThan(html.indexOf('type="password"'));
    const lain = render(l, "ke=%2Fms%2Fo%2Fx");
    expect(lain.indexOf(laluan)).toBeLessThan(lain.indexOf('type="password"'));
  });

  it.each(lokal)("pemisah={false} hides the separator line but keeps the buttons (%s)", (l) => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale={l} messages={mesej[l]}>
        <ButangDemo
          lokal={l}
          butang={butang}
          umurJam={umurJam}
          tetingkapMinit={tetingkapMinit}
          ralat={null}
          minit={null}
          pemisah={false}
        />
      </NextIntlClientProvider>,
    );
    // The word "or" also occurs in other English text of the block, so look for the separator paragraph, not the word.
    const pemisah = html.match(/<p class="[^"]*pemisah[^"]*"[^>]*>[^<]*<\/p>/g) ?? [];
    expect(pemisah).toHaveLength(0);
    expect(html).not.toContain("pemisah");
    expect(html.match(new RegExp(`action="${laluan}"`, "g"))).toHaveLength(butang.length);
    for (const b of butang) expect(html).toContain(esc(terjemah(l)(b.label as "demo.cubaAdmin")));
  });

  it.each(lokal)("renders the separator word once (%s)", (l) => {
    for (const q of ["", "demo=1"]) {
      const html = render(l, q);
      const pemisah = html.match(/<p class="[^"]*pemisah[^"]*"[^>]*>[^<]*<\/p>/g) ?? [];
      expect(pemisah).toHaveLength(1);
      expect(pemisah[0]).toContain(esc(terjemah(l)("demo.atau")));
    }
  });
});

describe("optional helper line under a button", () => {
  const dengan = [...butang, { kunci: "hantu", label: "demo.cubaRumahHantu" }] as const;

  function paparkan(l: Lokal, senarai: readonly { kunci: string; label: string }[]): string {
    return renderToStaticMarkup(
      <NextIntlClientProvider locale={l} messages={mesej[l]}>
        <ButangDemo
          lokal={l}
          butang={senarai}
          umurJam={umurJam}
          tetingkapMinit={tetingkapMinit}
          ralat={null}
          minit={null}
        />
      </NextIntlClientProvider>,
    );
  }

  it.each(lokal)("shows the helper of a label that has one, once, and links it to its button (%s)", (l) => {
    const html = paparkan(l, dengan);
    const teks = esc(terjemah(l)("demo.cubaRumahHantuBantuan" as "demo.cubaAdmin"));
    expect(html.split(teks)).toHaveLength(2);
    expect(html).toContain(esc(terjemah(l)("demo.cubaRumahHantu" as "demo.cubaAdmin")));
    const id = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`<p id="${id}"`);
    expect(html.match(/aria-describedby=/g)).toHaveLength(1);
  });

  it.each(lokal)("adds no helper and no aria-describedby for buttons without one (%s)", (l) => {
    const html = paparkan(l, butang);
    expect(html).not.toContain("aria-describedby");
    expect(html).not.toContain("bantuan");
  });
});

describe("demo errors", () => {
  const kod = ["mati", "had", "penuh", "gagal", "sertaiTiada"] as const;
  const kombinasi = lokal.flatMap((l) => kod.map((k) => [l, k] as const));

  it.each(kombinasi)("%s: ?demo=%s renders one role=alert with the translated text", (l, k) => {
    const html = render(l, k === "had" ? `demo=${k}&minit=7` : `demo=${k}`);
    expect(html.match(/role="alert"/g)).toHaveLength(1);
    const teks = terjemah(l)(`ralat.demo.${k}`, { minit: 7 });
    expect(html).toMatch(new RegExp(`<p role="alert"[^>]*>${esc(teks).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</p>`));
    // an error comes from a demo attempt: the block is on top
    expect(html.indexOf(laluan)).toBeLessThan(html.indexOf('type="password"'));
  });

  it.each(lokal)("had names the wait in minutes (%s)", (l) => {
    const html = render(l, "demo=had&minit=13");
    expect(html).toContain("13");
    expect(html).toContain(esc(terjemah(l)("ralat.demo.had", { minit: 13 })));
  });

  it.each(lokal)("had without a minit shows the window it was given (%s)", (l) => {
    const html = render(l, "demo=had");
    expect(html).toContain(esc(terjemah(l)("ralat.demo.had", { minit: tetingkapMinit })));
  });

  it.each(lokal)("had without a valid minit shows a number, never null or NaN (%s)", (l) => {
    for (const q of ["demo=had", "demo=had&minit=abc", "demo=had&minit=0", "demo=had&minit=99999"]) {
      const html = render(l, q);
      const amaran = html.match(/<p role="alert"[^>]*>([^<]*)<\/p>/)?.[1] ?? "";
      expect(amaran).not.toBe("");
      expect(amaran).not.toMatch(/null|undefined|NaN|\{minit\}/);
      expect(amaran).toMatch(/\d/);
    }
  });

  it.each(lokal)("an unknown ?demo= value renders no alert and the block on top (%s)", (l) => {
    for (const q of ["demo=hack", "demo=", "demo=MATI", "demo=0"]) {
      const html = render(l, q);
      expect(html).not.toContain('role="alert"');
      expect(html.indexOf(laluan)).toBeLessThan(html.indexOf('type="password"'));
    }
  });

  it.each(lokal)("an error text from the URL is never echoed raw (%s)", (l) => {
    const html = render(l, "demo=%3Cscript%3E&minit=%3Cscript%3E");
    expect(html).not.toContain("<script>");
  });
});

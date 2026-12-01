// Render tests of the "Join this session" block (demo R11). The real teras messages feed a real provider, so the text
// asserted is whatever the message files say, never a sentence copied into this file.

import en from "@rangka/teras/mesej/en.json" with { type: "json" };
import ms from "@rangka/teras/mesej/ms.json" with { type: "json" };
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ query: "" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(m.query),
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
}));

import BorangMasuk from "./BorangMasuk";

const mesej = { ms, en } as const;
type Lokal = keyof typeof mesej;
const lokal: readonly Lokal[] = ["ms", "en"];
const butang = [
  { kunci: "admin", label: "demo.cubaAdmin" },
  { kunci: "guru", label: "demo.cubaGuru" },
] as const;
const demo = { butang, umurJam: 6, tetingkapMinit: 17 };
const ke = "/ms/o/demo-abc123/hadir/sesi-1";
const laluanSertai = "/api/demo/sertai";
const laluanMula = "/api/demo/mula";

const esc = (s: string): string =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");

function render(l: Lokal, sertai?: { ke: string }, query = ""): string {
  m.query = query;
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={l} messages={mesej[l]}>
      <BorangMasuk locale={l} demo={demo} {...(sertai ? { sertai } : {})} />
    </NextIntlClientProvider>,
  );
}

const terjemah = (l: Lokal) => createTranslator({ locale: l, messages: mesej[l] });

describe("BorangMasuk with the sertai prop", { timeout: 60_000 }, () => {
  it.each(lokal)("renders one join form with hidden lokal and ke and one submit button (%s)", (l) => {
    const html = render(l, { ke });
    const borang = (html.match(/<form\b[^>]*>/g) ?? []).filter((f) => f.includes(`action="${laluanSertai}"`));
    expect(borang).toHaveLength(1);
    expect(borang[0]).toContain('method="post"');
    expect(html).toContain(`name="lokal" value="${l}"`);
    expect(html).toContain(`name="ke" value="${ke}"`);
    const mula = html.indexOf(`action="${laluanSertai}"`);
    const bahagian = html.slice(mula, html.indexOf("</form>", mula));
    expect(bahagian.match(/<button\b/g)).toHaveLength(1);
    expect(bahagian).toContain('type="submit"');
  });

  it.each(lokal)("reads the heading, sentence and button from demo.sertai.* (%s)", (l) => {
    const html = render(l, { ke });
    const t = terjemah(l);
    expect(html).toMatch(
      new RegExp(`<h2[^>]*>${esc(t("demo.sertai.tajuk")).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</h2>`),
    );
    expect(html).toContain(esc(t("demo.sertai.terangan")));
    expect(html).toContain(esc(t("demo.sertai.butang")));
  });

  it.each(lokal)("puts the join block before the demo block and the password form (%s)", (l) => {
    for (const q of ["", "demo=1"]) {
      const html = render(l, { ke }, q);
      const sertai = html.indexOf(laluanSertai);
      expect(sertai).toBeGreaterThan(-1);
      expect(sertai).toBeLessThan(html.indexOf(laluanMula));
      expect(sertai).toBeLessThan(html.indexOf('type="password"'));
    }
  });

  it.each(lokal)("keeps the demo block, its buttons and its 'or' line (%s)", (l) => {
    const html = render(l, { ke });
    expect(html.match(new RegExp(`action="${laluanMula}"`, "g"))).toHaveLength(butang.length);
    const pemisah = html.match(/<p class="[^"]*pemisah[^"]*"[^>]*>[^<]*<\/p>/g) ?? [];
    expect(pemisah).toHaveLength(1);
    expect(pemisah[0]).toContain(esc(terjemah(l)("demo.atau")));
  });

  it.each(lokal)("never nests a form (%s)", (l) => {
    const html = render(l, { ke });
    let dalam = 0;
    for (const [tag] of html.matchAll(/<form\b|<\/form>/g)) {
      dalam += tag === "</form>" ? -1 : 1;
      expect(dalam).toBeLessThanOrEqual(1);
    }
    expect(dalam).toBe(0);
    expect([...html.matchAll(/<form\b/g)]).toHaveLength(butang.length + 2);
  });

  it.each(lokal)("escapes the ke value (%s)", (l) => {
    const html = render(l, { ke: '/ms/o/x"><script>/hadir/y' });
    expect(html).not.toContain("<script>");
  });

  it.each(lokal)("without the prop nothing changes: no join block (%s)", (l) => {
    const html = render(l);
    expect(html).not.toContain(laluanSertai);
    expect(html).not.toContain(esc(terjemah(l)("demo.sertai.butang")));
    expect([...html.matchAll(/<form\b/g)]).toHaveLength(butang.length + 1);
    expect(html.indexOf(laluanMula)).toBeLessThan(html.indexOf('type="password"'));
  });
});

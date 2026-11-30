// Render tests of the shared app home page: the demo block appears only when `demo` is given, the rest always does.
// The real teras messages feed a real provider, so no sentence is copied into this file.

import en from "@rangka/teras/mesej/en.json" with { type: "json" };
import ms from "@rangka/teras/mesej/ms.json" with { type: "json" };
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { laluanMasukDemo } from "../masuk/keadaanDemo";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(""),
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}));
vi.mock("../xray/TogolXRay", () => ({ default: () => <button type="button" data-uji="xray" /> }));

import RumahAplikasi from "./RumahAplikasi";

const mesej = { ms, en } as const;
type Lokal = keyof typeof mesej;
const lokal: readonly Lokal[] = ["ms", "en"];
const laluan = "/api/demo/mula";
const butang = [
  { kunci: "admin", label: "demo.cubaAdmin" },
  { kunci: "guru", label: "demo.cubaGuru" },
] as const;
const nama = "Nama Uji";
const garis = "Garis Uji";
const tajuk = "Tajuk Uji";
const pengenalan = "Pengenalan uji.";

function render(l: Lokal, dengan: boolean): string {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={l} messages={mesej[l]}>
      <RumahAplikasi
        nama={nama}
        garis={garis}
        tajuk={tajuk}
        pengenalan={pengenalan}
        lokal={l}
        demo={dengan ? { butang, umurJam: 6, tetingkapMinit: 17 } : undefined}
        togolBahasa={<span data-uji="togol" />}
        pautanMasuk={
          <a href={laluanMasukDemo} data-uji="masuk">
            masuk
          </a>
        }
      />
    </NextIntlClientProvider>,
  );
}

describe("RumahAplikasi", () => {
  it.each(lokal)("renders the shell parts in both cases (%s)", (l) => {
    for (const dengan of [true, false]) {
      const html = render(l, dengan);
      expect(html).toContain('data-rangka="bar"');
      expect(html).toContain(nama);
      expect(html).toContain(garis);
      expect(html).toMatch(new RegExp(`<h1[^>]*>${tajuk}</h1>`));
      expect(html).toContain(pengenalan);
      expect(html).toContain('data-uji="togol"');
      expect(html).toContain('data-uji="xray"');
      expect(html).toContain(`href="${laluanMasukDemo}"`);
      expect(html.indexOf('data-uji="togol"')).toBeLessThan(html.indexOf('data-uji="xray"'));
    }
  });

  it.each(lokal)("with demo: one post form per button, no separator (%s)", (l) => {
    const html = render(l, true);
    const borang = (html.match(/<form\b[^>]*>/g) ?? []).filter((f) => f.includes(`action="${laluan}"`));
    expect(borang).toHaveLength(butang.length);
    for (const f of borang) expect(f).toContain('method="post"');
    expect(html).not.toContain("pemisah");
    expect(html.indexOf(laluan)).toBeLessThan(html.indexOf('data-uji="masuk"'));
  });

  it.each(lokal)("without demo: no demo form (%s)", (l) => {
    const html = render(l, false);
    expect(html).not.toContain(laluan);
    expect(html).not.toContain("<form");
  });
});

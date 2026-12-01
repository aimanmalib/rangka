import peratus from "@rangka/aplikasi/xray/peratus.json" with { type: "json" };
import { NextIntlClientProvider } from "next-intl";
import * as React from "react";
import { type ComponentType, createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BinaKiro from "@/app/[locale]/_laman/BinaKiro";
import DuaAplikasi from "@/app/[locale]/_laman/DuaAplikasi";
import Had from "@/app/[locale]/_laman/Had";
import Hero from "@/app/[locale]/_laman/Hero";
import Kaki from "@/app/[locale]/_laman/Kaki";
import Masalah from "@/app/[locale]/_laman/Masalah";
import Pentas from "@/app/[locale]/_laman/Pentas";
import TandaJenama from "@/app/[locale]/_laman/TandaJenama";
import UntukJuri from "@/app/[locale]/_laman/UntukJuri";
import Xray from "@/app/[locale]/_laman/Xray";
import { gambarProduk } from "@/lib/konfigJuri";
import { demoUntukLaman, konfigLaman, urlDemoLaman } from "@/lib/konfigLaman";
import en from "../../mesej/en.json" with { type: "json" };
import ms from "../../mesej/ms.json" with { type: "json" };

// Bentuk dan sambungan sahaja; teks dibaca daripada fail mesej, bukan ditaip di sini.
// Shape and wiring only; text is read from the message files, not typed here.

const mesej = { en, ms } as const;
type Lokal = keyof typeof mesej;
const lokal: Lokal[] = ["en", "ms"];

// The vitest "laman" project compiles .tsx with the classic JSX transform (tsconfig jsx: preserve),
// so the components call React.createElement; Next supplies the automatic runtime in the app itself.
(globalThis as { React?: typeof React }).React = React;

type PropsPembekal = { locale: string; messages: object; timeZone: string; children?: ReactNode };
const Pembekal = NextIntlClientProvider as unknown as ComponentType<PropsPembekal>;

function render<P extends object>(Komponen: ComponentType<P>, locale: Lokal, props?: P): string {
  const anak: ReactNode = createElement(Komponen, props ?? null);
  return renderToStaticMarkup(
    createElement(Pembekal, { locale, messages: mesej[locale], timeZone: "Asia/Kuala_Lumpur" }, anak),
  );
}

function semua(html: string, pola: RegExp): string[] {
  return [...html.matchAll(pola)].map((m) => m[0]);
}

describe.each(lokal)("halaman utama (%s)", (l) => {
  const teks = mesej[l].laman;
  const sedia = demoUntukLaman().filter((d) => d.sedia);

  it("hero: h1 with both lines, one data-cta link per ready demo in config order, no sign-in link", () => {
    const html = render(Hero, l);
    expect(html).toMatch(/<section[^>]*aria-labelledby="tajuk-laman"/);
    expect(html).toMatch(/<h1 id="tajuk-laman"/);
    const h1 = html.slice(html.indexOf("<h1"), html.indexOf("</h1>"));
    expect(h1).toContain(teks.tajukA);
    expect(h1).toContain(teks.tajukB);
    expect(semua(h1, /<span/g)).toHaveLength(2);
    expect(html).toContain(teks.pengenalan);

    const cta = semua(html, /<a [^>]*data-cta="[^"]+"[^>]*>/g);
    expect(cta).toHaveLength(sedia.length);
    expect(sedia.length).toBeGreaterThanOrEqual(2);
    sedia.forEach((d, i) => {
      expect(cta[i]).toContain(`href="${urlDemoLaman(d, l)}"`);
      expect(cta[i]).toContain(`data-cta="${d.kunci}"`);
    });
    expect(html).not.toMatch(/href="[^"]*\/masuk"/);
  });

  it("stage: browser picture and phone picture with alt, size from config, both eager", () => {
    const html = render(Pentas, l);
    const img = semua(html, /<img [^>]*>/g);
    expect(img).toHaveLength(2);
    const desktop = gambarProduk("tempah", "desktop", l);
    const telefon = gambarProduk("hadir", "telefon", l);
    expect(img[0]).toContain(`src="${desktop.src}"`);
    expect(img[0]).toContain(`width="${desktop.lebar}"`);
    expect(img[0]).toContain(`height="${desktop.tinggi}"`);
    expect(img[0]).toContain(`alt="${teks.wira.altDesktop}"`);
    expect(img[1]).toContain(`src="${telefon.src}"`);
    expect(img[1]).toContain(`alt="${teks.wira.altTelefon}"`);
    for (const i of img) {
      expect(i).toContain('loading="eager"');
      expect(i).toMatch(/fetchpriority="high"/i);
    }
    expect(html).toContain(teks.wira.alamat);
    expect(html).toContain(teks.wira.kapsyen);
  });

  it("two apps: a lazy phone picture with non-empty alt, a heading and a demo link without data-cta", () => {
    const html = render(DuaAplikasi, l);
    const img = semua(html, /<img [^>]*>/g);
    expect(img).toHaveLength(2);
    for (const i of img) {
      expect(i).toContain('loading="lazy"');
      expect(i).toMatch(/alt="[^"]+"/);
    }
    expect(semua(html, /<h3/g)).toHaveLength(2);
    expect(html).not.toContain("data-cta");
    for (const d of sedia) expect(html).toContain(`href="${urlDemoLaman(d, l)}"`);
  });

  it("problem: heading, text and source line", () => {
    const html = render(Masalah, l);
    expect(html).toContain(`>${teks.masalah.tajuk}</h2>`);
    expect(html).toContain(teks.masalah.teks);
    expect(html).toContain(teks.masalah.sumber);
  });

  it("X-ray: one bar per app with the width of its skeleton percentage", () => {
    const html = render(Xray, l);
    expect(semua(html, /<li/g)).toHaveLength(2);
    for (const app of ["tempah", "hadir"] as const) {
      expect(html).toContain(`width:${peratus[app].peratusRangka}%`);
    }
  });

  it("Kiro: a labelled list of seven numbers and the two links from config", () => {
    const html = render(BinaKiro, l);
    expect(html).toContain("<dl");
    expect(html).toContain(`aria-label="${teks.kiro.label}"`);
    expect(semua(html, /<dt/g)).toHaveLength(7);
    expect(semua(html, /<dd/g)).toHaveLength(7);
    expect(html).toContain(`href="${konfigLaman.pautan.kiro}"`);
    expect(html).toContain(`href="${konfigLaman.pautan.sesi}"`);
  });

  it("for judges: anchor target, four steps, a table with five criterion rows", () => {
    const html = render(UntukJuri, l);
    expect(html).toContain('id="untuk-juri"');
    const lis = html.slice(html.indexOf("<ol"), html.indexOf("</ol>"));
    expect(semua(lis, /<li/g)).toHaveLength(4);
    expect(html).toContain(urlDemoLaman(sedia[0] ?? { urlAsas: "" }, l));
    const tbody = html.slice(html.indexOf("<tbody"), html.indexOf("</tbody>"));
    expect(semua(tbody, /<tr/g)).toHaveLength(5);
    expect(semua(html, /<th scope="col"/g)).toHaveLength(2);
    expect(html).not.toContain("<caption");
    for (const k of Object.values(teks.juri.kriteria)) expect(tbody).toContain(k.nama);
  });

  it("limits: four list items", () => {
    const html = render(Had, l);
    expect(semua(html, /<li/g)).toHaveLength(4);
  });

  it("footer: repo and licence links from config, builder and event lines", () => {
    const html = render(Kaki, l);
    expect(html).toContain("<footer");
    expect(html).toContain(`href="${konfigLaman.pautan.repo}"`);
    expect(html).toContain(`href="${konfigLaman.pautan.lesen}"`);
    expect(html).toContain(teks.kaki.pembina);
    expect(html).toContain(teks.kaki.acara);
  });

  it("brand mark: an svg with role img and the translated label", () => {
    const html = render(TandaJenama, l, { saiz: 32 });
    expect(html).toContain('role="img"');
    expect(html).toContain(`aria-label="${teks.tandaJenama}"`);
    expect(html).toContain('width="32"');
  });
});

describe("mesej laman", () => {
  it("no component still needs the removed demo and asas blocks", () => {
    for (const l of lokal) {
      expect(mesej[l].laman).not.toHaveProperty("demo");
      expect(mesej[l].laman).not.toHaveProperty("asas");
      expect(mesej[l].laman).not.toHaveProperty("tajuk");
    }
  });
});

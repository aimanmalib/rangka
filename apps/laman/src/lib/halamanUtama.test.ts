import { readFileSync } from "node:fs";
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
import juri from "@/app/[locale]/juri.module.css";
import angka from "@/lib/angka.json" with { type: "json" };
import { gambarProduk, gambarProdukTanpa, pautanResit } from "@/lib/konfigJuri";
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

  it("stage: each frame is two stacked pictures, X-ray off in flow and X-ray on with the only alt, sizes from config, all eager", () => {
    const html = render(Pentas, l);
    const img = semua(html, /<img [^>]*>/g);
    expect(img).toHaveLength(4);
    const desktop = gambarProduk("tempah", "desktop", l);
    const desktopTanpa = gambarProdukTanpa("tempah", "desktop", l);
    const telefon = gambarProduk("hadir", "telefon", l);
    const telefonTanpa = gambarProdukTanpa("hadir", "telefon", l);
    const [dMati, dHidup, tMati, tHidup] = img;
    expect(dMati).toContain(`src="${desktopTanpa.src}"`);
    expect(dHidup).toContain(`src="${desktop.src}"`);
    expect(tMati).toContain(`src="${telefonTanpa.src}"`);
    expect(tHidup).toContain(`src="${telefon.src}"`);
    for (const [mati, hidup, ukuran] of [
      [dMati, dHidup, desktop],
      [tMati, tHidup, telefon],
    ] as const) {
      for (const i of [mati, hidup]) {
        expect(i).toContain(`width="${ukuran.lebar}"`);
        expect(i).toContain(`height="${ukuran.tinggi}"`);
      }
      // exactly one non-empty alt per frame: the X-ray-on picture; the other is hidden from assistive tech
      expect(mati).toContain('alt=""');
      expect(mati).toContain('aria-hidden="true"');
      expect(hidup).not.toContain('alt=""');
      expect(hidup).not.toContain("aria-hidden");
    }
    expect(dHidup).toContain(`alt="${teks.wira.altDesktop}"`);
    expect(tHidup).toContain(`alt="${teks.wira.altTelefon}"`);
    expect(semua(html, /alt="[^"]+"/g)).toHaveLength(2);
    for (const i of img) {
      expect(i).toContain('loading="eager"');
      expect(i).toMatch(/fetchpriority="high"/i);
    }
    expect(html).toContain(teks.wira.alamat);
    expect(html).toContain(teks.wira.kapsyen);
    expect(teks.wira).not.toHaveProperty("legenda");
  });

  it("hero: the stage is inside the hero section, after the text", () => {
    const html = render(Hero, l);
    expect(semua(html, /<img /g)).toHaveLength(4);
    expect(html.indexOf("<h1")).toBeLessThan(html.indexOf("<img"));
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
    // the criteria table is the first one; the Receipts table has its own head
    const kriteria = html.slice(0, html.indexOf('id="tajuk-resit"'));
    expect(semua(kriteria, /<th scope="col"/g)).toHaveLength(2);
    expect(html).not.toContain("<caption");
    for (const k of Object.values(teks.juri.kriteria)) expect(tbody).toContain(k.nama);
  });

  it("receipts: heading, sentence, one row per config entry, numbers from the same JSON, links under the repo", () => {
    const html = render(UntukJuri, l);
    expect(html).toContain(`id="tajuk-resit"`);
    expect(html).toContain(`>${teks.juri.resit.tajuk}</h3>`);
    expect(html).toContain(teks.juri.resit.teks);
    const jadual = html.slice(html.indexOf('aria-labelledby="tajuk-resit"'));
    const tbody = jadual.slice(jadual.indexOf("<tbody"), jadual.indexOf("</tbody>"));
    const baris = semua(tbody, /<tr [^>]*data-resit="[^"]+"[\s\S]*?<\/tr>/g);
    expect(baris).toHaveLength(konfigLaman.resit.length);
    const angkaBilangan = new Intl.NumberFormat(l, { maximumFractionDigits: 2 });
    const peratusBilangan = new Intl.NumberFormat(l, { style: "percent" });
    const nilai: Record<string, number> = { ...angka };
    const peratusKunci: Record<string, number> = {
      tempah: peratus.tempah.peratusRangka,
      hadir: peratus.hadir.peratusRangka,
    };
    konfigLaman.resit.forEach(({ kunci, sumber }, i) => {
      const b = baris[i] ?? "";
      expect(b).toContain(`data-resit="${kunci}"`);
      const sel = b.match(/<td[^>]*data-angka=""[^>]*>([^<]*)<\/td>/);
      const sebutan = peratusKunci[kunci];
      if (sebutan === undefined) {
        expect(sel?.[1]).toBe(angkaBilangan.format(nilai[kunci] ?? Number.NaN));
      } else {
        expect(sel?.[1]).toBe(peratusBilangan.format(sebutan / 100));
        expect(sel?.[1]).toContain("%");
      }
      // the number cell carries the class whose rule holds white-space: nowrap (checked in the CSS source below)
      if (juri.resitAngka) expect(sel?.[0]).toContain(juri.resitAngka);
      const href = b.match(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/);
      expect(href?.[1]?.startsWith(konfigLaman.pautan.repo)).toBe(true);
      expect(href?.[1]).toBe(pautanResit(konfigLaman.pautan.repo, sumber));
      expect(href?.[2]).toBe(sumber);
    });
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
  it("receipts CSS: the number cell never wraps and only the source path may break", () => {
    const css = readFileSync(new URL("../app/[locale]/juri.module.css", import.meta.url), "utf8");
    const aturan = css.match(/\.resit td\.resitAngka\s*\{[^}]*\}/);
    expect(aturan?.[0]).toContain("white-space: nowrap");
    expect(css).toMatch(/\.resitPautan\s*\{[^}]*overflow-wrap: anywhere/);
  });

  it("no component still needs the removed demo and asas blocks", () => {
    for (const l of lokal) {
      expect(mesej[l].laman).not.toHaveProperty("demo");
      expect(mesej[l].laman).not.toHaveProperty("asas");
      expect(mesej[l].laman).not.toHaveProperty("tajuk");
    }
  });
});

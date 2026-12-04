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
import Soalan from "@/app/[locale]/_laman/Soalan";
import TandaJenama from "@/app/[locale]/_laman/TandaJenama";
import UntukJuri from "@/app/[locale]/_laman/UntukJuri";
import Xray from "@/app/[locale]/_laman/Xray";
import juri from "@/app/[locale]/juri.module.css";
import PautanDemo from "@/app/[locale]/masuk/PautanDemo";
import angka from "@/lib/angka.json" with { type: "json" };
import { gambarProduk, gambarProdukTanpa, pautanResit, sahkanVideo, urlVideo } from "@/lib/konfigJuri";
import { demoUntukLaman, konfigLaman, pilihanAngka, urlDemoLaman } from "@/lib/konfigLaman";
import terasEn from "../../../../packages/teras/mesej/en.json" with { type: "json" };
import terasMs from "../../../../packages/teras/mesej/ms.json" with { type: "json" };
import benihHadir from "../../../hadir/benih.json" with { type: "json" };
import hadirEn from "../../../hadir/mesej/en.json" with { type: "json" };
import hadirMs from "../../../hadir/mesej/ms.json" with { type: "json" };
import tempahEn from "../../../tempah/mesej/en.json" with { type: "json" };
import tempahMs from "../../../tempah/mesej/ms.json" with { type: "json" };
import en from "../../mesej/en.json" with { type: "json" };
import ms from "../../mesej/ms.json" with { type: "json" };

// Bentuk dan sambungan sahaja; teks dibaca daripada fail mesej, bukan ditaip di sini.
// Shape and wiring only; text is read from the message files, not typed here.

const mesej = { en, ms } as const;
const terasMesej = { en: terasEn, ms: terasMs } as const;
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

  it("Kiro: a labelled list of eight numbers (agent hooks, not IDE hook files) and the two links from config", () => {
    const html = render(BinaKiro, l);
    expect(html).toContain("<dl");
    expect(html).toContain(`aria-label="${teks.kiro.label}"`);
    expect(semua(html, /<dt/g)).toHaveLength(8);
    expect(semua(html, /<dd/g)).toHaveLength(8);
    expect(html).toContain(`>${teks.kiro.hookEjen}</dt>`);
    expect(html).toContain(`>${teks.kiro.logHook}</dt>`);
    expect(html).not.toContain(`>${(teks.kiro as Record<string, string>).hooks}</dt>`);
    expect(teks.kiro).not.toHaveProperty("hooks");
    expect(angka).not.toHaveProperty("hooks");
    expect(html).toContain(`href="${konfigLaman.pautan.kiro}"`);
    expect(html).toContain(`href="${konfigLaman.pautan.sesi}"`);
  });

  it("for judges: anchor target, six steps in key order, a table with five criterion rows", () => {
    const html = render(UntukJuri, l);
    expect(html).toContain('id="untuk-juri"');
    expect(html).toContain(`>${teks.juri.langkahTajuk}</h3>`);
    const lis = html.slice(html.indexOf("<ol"), html.indexOf("</ol>"));
    const kunciLangkah = Object.keys(teks.juri).filter((k) => /^langkah\d+$/.test(k));
    expect(kunciLangkah).toHaveLength(6);
    expect(semua(lis, /<li/g)).toHaveLength(kunciLangkah.length);
    const html1 = (s: string) => s.replace(/&/g, "&amp;").replace(/'/g, "&#x27;");
    const kedudukan = kunciLangkah.map((k) =>
      lis.indexOf(html1((teks.juri as unknown as Record<string, string>)[k] ?? "\u0000")),
    );
    expect(kedudukan.every((n) => n >= 0)).toBe(true);
    expect([...kedudukan].sort((a, c) => a - c)).toEqual(kedudukan);
    expect(lis).toContain(html1(teks.juri.langkah6));
    expect(html).toContain(urlDemoLaman(sedia[0] ?? { urlAsas: "" }, l));
    const tbody = html.slice(html.indexOf("<tbody"), html.indexOf("</tbody>"));
    expect(semua(tbody, /<tr/g)).toHaveLength(5);
    // the criteria table is the first one; the Receipts table has its own head
    const kriteria = html.slice(0, html.indexOf('id="tajuk-resit"'));
    expect(semua(kriteria, /<th scope="col"/g)).toHaveLength(2);
    expect(html).not.toContain("<caption");
    for (const k of Object.values(teks.juri.kriteria)) expect(tbody).toContain(k.nama);
    expect(teks.juri.kriteria.persembahan.lihat).toContain(l === "en" ? "six steps" : "enam langkah");
  });

  it("step 5 names the join button with the exact label of the sign-in block (root messages)", () => {
    expect(teks.juri.langkah5).toContain(terasMesej[l].demo.sertai.butang);
  });

  it("step 4 names the open seeded Hadir session and the exact Hadir labels", () => {
    const terbuka = benihHadir.sesi.filter((x: { ditutup: boolean }) => !x.ditutup);
    expect(terbuka).toHaveLength(1);
    const hadir = { en: hadirEn, ms: hadirMs }[l];
    expect(teks.juri.langkah4).toContain(terbuka[0]?.tajuk ?? "\u0000");
    expect(teks.juri.langkah4).toContain(hadir.status.hadir.dibuka);
    expect(teks.juri.langkah4).toContain(hadir.hadir.senarai.paparan);
    expect(teks.juri.langkah4).toContain(hadir.hadir.senarai.buka);
  });

  it("impact row tells how to see a rule change: Tempah's own labels for Settings, slot length and Save", () => {
    const tempah = { en: tempahEn, ms: tempahMs }[l].tempah.tetapan;
    const lihat = teks.juri.kriteria.impak.lihat;
    expect(tempah.tajuk.length).toBeGreaterThan(0);
    expect(lihat).toContain(tempah.tajuk);
    expect(lihat).toContain(tempah.peraturan.panjangSlot);
    expect(lihat).toContain(tempah.peraturan.simpan);
  });

  it("FAQ: four details right after the steps and before the criteria table, no script", () => {
    const html = render(UntukJuri, l);
    const mula = html.indexOf("</ol>");
    const soalan = html.slice(html.indexOf("<details"), html.lastIndexOf("</details>"));
    expect(mula).toBeGreaterThan(-1);
    expect(html.indexOf("<details")).toBeGreaterThan(mula);
    expect(html.lastIndexOf("</details>")).toBeLessThan(html.indexOf('id="tajuk-kriteria"'));
    expect(semua(html, /<details/g)).toHaveLength(4);
    expect(semua(html, /<summary/g)).toHaveLength(4);
    expect(html).not.toContain("<script");
    for (const s of Object.values(teks.juri.soalan)) expect(soalan).toContain(s.tanya);
  });

  it("FAQ answers take their numbers from the generated files through placeholders", () => {
    const html = render(Soalan, l);
    const nf = new Intl.NumberFormat(l);
    expect(html).toContain(nf.format(angka.sesiLog));
    expect(html).toContain(`${nf.format(peratus.tempah.peratusRangka)} %`);
    expect(html).toContain(`${nf.format(peratus.hadir.peratusRangka)} %`);
    expect(html).not.toMatch(/[{}]/);
  });

  it("FAQ messages hold placeholders, not the current numbers", () => {
    const j = teks.juri.soalan;
    expect(j.kiro.jawab).toContain("{sesiLog}");
    expect(j.xray.jawab).toContain("{tempah}");
    expect(j.xray.jawab).toContain("{hadir}");
    for (const nilai of [angka.sesiLog, peratus.tempah.peratusRangka, peratus.hadir.peratusRangka]) {
      for (const a of [j.kiro.jawab, j.xray.jawab]) expect(a).not.toMatch(new RegExp(`(?<![\\w{])${nilai}(?![\\w}])`));
    }
    // apart from the placeholders these two answers hold no digit at all
    for (const a of [j.kiro.jawab, j.xray.jawab]) expect(a.replace(/\{[^}]*\}/g, "")).not.toMatch(/\d/);
  });

  it("video: the real konfig.json holds a URL that sahkanVideo accepts and urlVideo returns, and the page links it", () => {
    const mentah = JSON.parse(readFileSync(new URL("../../konfig.json", import.meta.url), "utf8")) as {
      video: unknown;
    };
    const video = sahkanVideo(mentah.video);
    const url = urlVideo(video);
    expect(url).not.toBeNull();
    expect(url).toBe(konfigLaman.video.youtube);
    const html = render(UntukJuri, l);
    const pautan = html.match(/<a [^>]*data-video=""[^>]*>[^<]*<\/a>/)?.[0] ?? "";
    expect(pautan).toContain(`href="${url}"`);
    expect(pautan).toContain(`>${teks.juri.video}</a>`);
  });

  it("Presentation row names the video in both languages", () => {
    expect(teks.juri.kriteria.persembahan.lihat.toLowerCase()).toContain("video");
  });

  it("video: no link while video.youtube is empty, one link that opens a new tab when it holds a YouTube URL", () => {
    expect(render(UntukJuri, l, { video: { youtube: "" } })).not.toContain("data-video");
    expect(render(UntukJuri, l, { video: { youtube: "" } })).not.toContain(teks.juri.video);
    const url = "https://www.youtube.com/watch?v=abc123";
    const html = render(UntukJuri, l, { video: { youtube: url } });
    const pautan = html.match(/<a [^>]*data-video=""[^>]*>[^<]*<\/a>/)?.[0] ?? "";
    expect(pautan).toContain(`href="${url}"`);
    expect(pautan).toContain('target="_blank"');
    expect(pautan).toContain("noopener");
    expect(pautan).toContain(`>${teks.juri.video}</a>`);
    expect(html).not.toMatch(/<iframe|<script/);
  });

  it("sign-in page: one line with two demo links built from the config", () => {
    const html = render(PautanDemo, l);
    const a = semua(html, /<a [^>]*>[^<]*<\/a>/g);
    expect(a).toHaveLength(sedia.length);
    sedia.forEach((d, i) => {
      expect(a[i]).toContain(`href="${urlDemoLaman(d, l)}"`);
      expect(a[i]).toContain(`>${teks.cuba[d.kunci as "tempah" | "hadir"]}</a>`);
    });
  });

  it("header: exactly one link to the judges' section and none to the sign-in page", () => {
    const kod = readFileSync(new URL("../app/[locale]/_laman/Kepala.tsx", import.meta.url), "utf8");
    expect(kod.match(/href="#untuk-juri"/g)).toHaveLength(1);
    expect(kod).toContain('t("laman.untukJuriNav")');
    expect(kod).not.toContain("cubaDemo");
    expect(kod).not.toContain("/masuk");
    expect(kod).not.toContain('"laman.masuk"');
    expect(teks).not.toHaveProperty("masuk");
  });

  it("title and description no longer call Rangka a SaaS skeleton", () => {
    for (const nilai of [teks.tajukMeta, teks.keteranganMeta, ...Object.values(konfigLaman.pwa.keterangan)]) {
      expect(nilai).not.toMatch(/saas/i);
    }
    expect(teks.tajukMeta.length).toBeGreaterThan(0);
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
        expect(sel?.[1]).toBe(new Intl.NumberFormat(l, pilihanAngka(kunci)).format(nilai[kunci] ?? Number.NaN));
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

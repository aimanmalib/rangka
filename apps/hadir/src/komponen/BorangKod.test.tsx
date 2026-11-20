// The outcome of a check-in is stated in text, in a live region (R14, R7, R8). The form is rendered on the server side of
// React (`renderToStaticMarkup`, no DOM library in the repo) with the state the action would answer, in both languages;
// the markup is then read for the live region. Expected sentences come from the message files through `createTranslator`,
// never from literals here.

import { readFileSync } from "node:fs";
import { type AbstractIntlMessages, createTranslator, NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { type KeadaanDaftar, mesejKeadaan } from "@/domain/borangKod";
import BorangKod from "./BorangKod";

// The app router `Link` needs a Next runtime; a plain anchor is enough to read the form.
vi.mock("@/i18n/navigation", async () => {
  const { createElement } = await import("react");
  return {
    Link: ({ href, children }: { href: string; children?: unknown }) => createElement("a", { href }, children as never),
  };
});

type Bahasa = "ms" | "en";
const bahasa: Bahasa[] = ["ms", "en"];
const mesej = (b: Bahasa) =>
  JSON.parse(readFileSync(new URL(`../../mesej/${b}.json`, import.meta.url), "utf8")) as AbstractIntlMessages;

const PANJANG_KOD = 6; // only the length of the field; any positive length works
const SAAT = 42;

function paparkan(b: Bahasa, awal: KeadaanDaftar | null): string {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={b} messages={mesej(b)} onError={() => {}}>
      <BorangKod
        slug="contoh"
        sesiId="s1"
        panjangKod={PANJANG_KOD}
        awal={awal}
        segarMs={250}
        hantar={async () => ({ jenis: "gagalUmum" })}
      />
    </NextIntlClientProvider>,
  );
}

/** The inner HTML of the first `<div>` whose opening tag matches `penanda`, found by counting nested `<div>`s. */
function bahagianDiv(html: string, penanda: RegExp): { tag: string; isi: string } | null {
  const buka = html.match(penanda);
  if (buka === null || buka.index === undefined) return null;
  const mula = buka.index + buka[0].length;
  let dalam = 1;
  for (const m of html.slice(mula).matchAll(/<(\/?)div\b/g)) {
    dalam += m[1] === "/" ? -1 : 1;
    if (dalam === 0) return { tag: buka[0], isi: html.slice(mula, mula + (m.index ?? 0)) };
  }
  return null;
}

const teksSahaja = (html: string): string =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Text a screen reader still gets: elements marked `aria-hidden` (the ticking lockout line) are left out. */
const tanpaTersembunyi = (html: string): string => html.replace(/<p\b[^>]*aria-hidden="true"[^>]*>.*?<\/p>/g, "");

const WILAYAH = /<div\b[^>]*aria-live="polite"[^>]*>/;

const keadaanDiuji: Array<{ nama: string; keadaan: KeadaanDaftar }> = [
  { nama: "kodSalah", keadaan: { jenis: "kodSalah" } },
  { nama: "terkunci", keadaan: { jenis: "terkunci", saat: SAAT } },
  { nama: "sibuk", keadaan: { jenis: "sibuk" } },
  { nama: "gagalUmum", keadaan: { jenis: "gagalUmum" } },
];

describe("BorangKod: the outcome is text in a live region", () => {
  for (const b of bahasa) {
    for (const { nama, keadaan } of keadaanDiuji) {
      it(`${b} ${nama}: the sentence is inside the aria-live region, as text`, () => {
        const html = paparkan(b, keadaan);
        const wilayah = bahagianDiv(html, WILAYAH);
        expect(wilayah, "no aria-live region").not.toBeNull();
        expect(wilayah?.tag).toMatch(/role="(status|alert)"/);
        expect(wilayah?.tag).toContain(`data-hasil="${keadaan.jenis}"`);

        const { kunci, param } = mesejKeadaan(keadaan, SAAT);
        // The key is only known at run time, so the catalogue-typed translator (key type `never`) is widened to a string key.
        const terjemah = createTranslator({ locale: b, messages: mesej(b) }) as unknown as (
          k: string,
          p?: Record<string, string | number>,
        ) => string;
        const jangka = terjemah(kunci, param ?? {});
        expect(jangka.trim()).not.toBe("");
        // The sentence is visible text and also reaches a screen reader (not only an aria-hidden copy).
        expect(teksSahaja(wilayah?.isi ?? "")).toContain(jangka);
        expect(teksSahaja(tanpaTersembunyi(wilayah?.isi ?? ""))).toContain(jangka);
      });
    }

    it(`${b}: the live region exists before any outcome, and is empty`, () => {
      const wilayah = bahagianDiv(paparkan(b, null), WILAYAH);
      expect(wilayah).not.toBeNull();
      expect(teksSahaja(wilayah?.isi ?? "")).toBe("");
    });
  }

  it("the lockout names the seconds left in the text, and disables the button; a busy or failed answer does not", () => {
    const kunci = paparkan("ms", { jenis: "terkunci", saat: SAAT });
    expect(teksSahaja(kunci)).toContain(String(SAAT));
    expect(kunci).toMatch(/<button\b[^>]*disabled/);
    for (const jenis of ["sibuk", "gagalUmum"] as const) {
      expect(paparkan("ms", { jenis })).not.toMatch(/<button\b[^>]*disabled/);
    }
  });

  it("the input is a numeric one-time-code field, and every id its aria-describedby names exists", () => {
    const html = paparkan("ms", { jenis: "kodSalah" });
    const input = html.match(/<input\b[^>]*>/)?.[0] ?? "";
    // Attribute-name case differs between React versions' server output, so the names are matched without case.
    expect(input).toMatch(/inputmode="numeric"/i);
    expect(input).toMatch(/autocomplete="one-time-code"/i);
    expect(input).toMatch(new RegExp(`maxlength="${PANJANG_KOD}"`, "i"));
    const rujuk = (input.match(/aria-describedby="([^"]*)"/)?.[1] ?? "").split(" ").filter(Boolean);
    for (const id of rujuk) expect(html, `aria-describedby names a missing id: ${id}`).toContain(`id="${id}"`);
  });

  it("a finished state replaces the form: no field and no submit, the text stays", () => {
    const html = paparkan("ms", { jenis: "sudahHadir", pada: "t" });
    expect(html).not.toMatch(/<input\b/);
    expect(html).not.toMatch(/type="submit"/);
    expect(teksSahaja(bahagianDiv(html, WILAYAH)?.isi ?? "")).not.toBe("");
  });
});

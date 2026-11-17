import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { KomponenPautan } from "../kerangka/jenis";
import KalendarBulan from "./KalendarBulan";
import { gridBulan } from "./kalendar";

// Pautan palsu: <a> dengan prop yang diterima / fake link: an <a> carrying the props it gets.
const Pautan: KomponenPautan = ({ locale: _locale, ...sisa }) => <a {...sisa} />;

const asas = { locale: "en", tahun: 2026, bulan: 11, hariMula: 1 as const };

describe("KalendarBulan", () => {
  it("renders a caption, 7 column headers with abbr and one cell per grid day", () => {
    const html = renderToStaticMarkup(<KalendarBulan {...asas} />);
    expect(html).toContain("<caption");
    expect(html).toContain("2026");
    expect(html.match(/<th [^>]*scope="col"/g)).toHaveLength(7);
    expect(html.match(/<th [^>]*abbr="[^"]+"/g)).toHaveLength(7);
    expect(html.match(/<td /g)).toHaveLength(gridBulan(2026, 11, 1).flat().length);
  });

  it("marks aria-current=date only on the picked day", () => {
    const html = renderToStaticMarkup(<KalendarBulan {...asas} pilihan="2026-11-15" hariIni="2026-11-17" />);
    expect(html.match(/aria-current="date"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="date"[^>]*>(?:<[^>]+>)*15</);
  });

  it("marks nothing when pilihan is missing or outside the grid", () => {
    expect(renderToStaticMarkup(<KalendarBulan {...asas} />)).not.toContain("aria-current");
    expect(renderToStaticMarkup(<KalendarBulan {...asas} pilihan="2030-01-01" />)).not.toContain("aria-current");
  });

  it("renders plain text when hrefUntuk is missing", () => {
    expect(renderToStaticMarkup(<KalendarBulan {...asas} Pautan={Pautan} />)).not.toContain("<a ");
  });

  it("renders one link per day with the href when hrefUntuk is given", () => {
    const html = renderToStaticMarkup(<KalendarBulan {...asas} Pautan={Pautan} hrefUntuk={(t) => `/hari/${t}`} />);
    expect(html.match(/<a /g)).toHaveLength(gridBulan(2026, 11, 1).flat().length);
    expect(html).toContain('href="/hari/2026-11-15"');
  });

  it("adds the screen-reader labels for the picked day and today", () => {
    const html = renderToStaticMarkup(
      <KalendarBulan
        {...asas}
        pilihan="2026-11-15"
        hariIni="2026-11-17"
        labelPilihan="Pilihan-Ujian"
        labelHariIni="Ini-Ujian"
      />,
    );
    expect(html.match(/Pilihan-Ujian/g)).toHaveLength(1);
    expect(html.match(/Ini-Ujian/g)).toHaveLength(1);
  });
});

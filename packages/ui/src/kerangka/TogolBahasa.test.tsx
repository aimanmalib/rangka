import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { KomponenPautan, PilihanBahasa } from "./jenis";
import TogolBahasa from "./TogolBahasa";

// Pautan palsu: <a> dengan prop yang diterima / fake link: an <a> carrying the props it gets.
const Pautan: KomponenPautan = ({ locale, ...sisa }) => <a data-locale={locale} {...sisa} />;

const pilihan: PilihanBahasa[] = [
  { locale: "aa", href: "/halaman", label: "Label-A", semasa: false },
  { locale: "bb", href: "/halaman", label: "Label-B", semasa: true },
];

describe("TogolBahasa", () => {
  const html = renderToStaticMarkup(<TogolBahasa label="Nama-nav" pilihan={pilihan} Pautan={Pautan} />);

  it("puts the given label on the nav", () => {
    expect(html).toContain('<nav aria-label="Nama-nav"');
  });

  it("renders one link per option", () => {
    expect(html.match(/<a /g)).toHaveLength(pilihan.length);
    expect(html).toContain("Label-A");
    expect(html).toContain("Label-B");
  });

  it("marks only the current option with aria-current=page", () => {
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page"[^>]*>Label-B</);
  });
});

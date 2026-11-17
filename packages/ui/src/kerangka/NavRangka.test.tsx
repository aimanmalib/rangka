import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ItemNavRangka, KomponenPautan } from "./jenis";
import NavRangka from "./NavRangka";

// Pautan palsu: <a> dengan prop yang diterima / fake link: an <a> carrying the props it gets.
const Pautan: KomponenPautan = (props) => <a {...props} />;

const item: ItemNavRangka[] = [
  { kunci: "satu", href: "/satu", label: "Label-Satu", ikon: "rumah", semasa: false },
  { kunci: "dua", href: "/dua", label: "Label-Dua", ikon: "gear", semasa: true },
];

describe("NavRangka", () => {
  const html = renderToStaticMarkup(<NavRangka label="Nama-nav" item={item} Pautan={Pautan} />);

  it("uses the given nav label and item labels", () => {
    expect(html).toContain('aria-label="Nama-nav"');
    expect(html).toContain("Label-Satu");
    expect(html).toContain("Label-Dua");
  });

  it("marks only the current item", () => {
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html.match(/data-aktif="ya"/g)).toHaveLength(1);
    expect(html).toMatch(/href="\/dua"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/dua"/);
  });

  it("renders one decorative icon per item", () => {
    expect(html.match(/<svg [^>]*aria-hidden="true"/g)).toHaveLength(item.length);
  });
});

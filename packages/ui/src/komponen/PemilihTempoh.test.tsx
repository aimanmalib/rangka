import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PemilihTempoh, { type PautanTempoh } from "./PemilihTempoh";

// Fake link: an <a> carrying the props it gets.
const Pautan: PautanTempoh = (props) => <a {...props} />;

const pilihan = [
  { kunci: "minggu", label: "Label-Minggu", href: "/minggu" },
  { kunci: "bulan", label: "Label-Bulan", href: "/bulan" },
];

function lukis(sebelum: string | null, selepas: string | null, semasa = "bulan") {
  return renderToStaticMarkup(
    <PemilihTempoh
      Pautan={Pautan}
      labelNav="Nama-nav"
      pilihan={pilihan}
      semasa={semasa}
      sebelum={{ label: "Label-Sebelum", href: sebelum }}
      selepas={{ label: "Label-Selepas", href: selepas }}
      teksTempoh="Teks-Tempoh"
    />,
  );
}

describe("PemilihTempoh", () => {
  it("takes every text from props and names the switch", () => {
    const html = lukis("/lalu", "/depan");
    for (const t of ["Nama-nav", "Label-Minggu", "Label-Bulan", "Label-Sebelum", "Label-Selepas", "Teks-Tempoh"]) {
      expect(html).toContain(t);
    }
  });

  it("marks the current kind only", () => {
    const html = lukis("/lalu", "/depan", "bulan");
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/<a [^>]*href="\/bulan"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/bulan"/);
    expect(html).not.toMatch(/href="\/minggu"[^>]*aria-current/);
  });

  it("renders previous and next as links with rel, and the period as a polite live region", () => {
    const html = lukis("/lalu", "/depan");
    expect(html).toMatch(/<a [^>]*href="\/lalu"[^>]*rel="prev"|rel="prev"[^>]*href="\/lalu"/);
    expect(html).toMatch(/<a [^>]*href="\/depan"[^>]*rel="next"|rel="next"[^>]*href="\/depan"/);
    expect(html).toMatch(/<p [^>]*aria-live="polite"[^>]*>Teks-Tempoh<\/p>/);
  });

  it("renders a disabled end as a span without a link", () => {
    const html = lukis(null, "/depan");
    expect(html).not.toContain('rel="prev"');
    expect(html).toMatch(/<span [^>]*aria-disabled="true"[^>]*>.*Label-Sebelum/);
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1);
    const habis = lukis(null, null);
    expect(habis.match(/aria-disabled="true"/g)).toHaveLength(2);
    expect(habis).not.toContain("rel=");
  });

  it("draws one decorative chevron per move control", () => {
    expect(lukis("/lalu", "/depan").match(/<svg [^>]*aria-hidden="true"/g)).toHaveLength(2);
  });
});

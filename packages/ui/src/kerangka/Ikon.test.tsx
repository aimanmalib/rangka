import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Ikon, { namaIkon } from "./Ikon";

describe("Ikon", () => {
  it("lists at least one icon", () => {
    expect(namaIkon.length).toBeGreaterThan(0);
  });

  it.each(namaIkon)("renders %s as a decorative svg", (nama) => {
    const html = renderToStaticMarkup(<Ikon nama={nama} />);
    expect(html).toMatch(/^<svg [^>]*aria-hidden="true"/);
    expect(html).toContain('stroke-width="1.75"');
  });

  it.each(["kalendar", "senarai", "semak", "carta"] as const)(
    "has the booking icon %s, drawn as stroke only",
    (nama) => {
      expect(namaIkon).toContain(nama);
      const html = renderToStaticMarkup(<Ikon nama={nama} />);
      expect(html).toContain('viewBox="0 0 24 24"');
      expect(html).toContain('fill="none"');
      expect(html).toContain('stroke="currentColor"');
    },
  );

  it("gives every icon its own drawing", () => {
    const lukisan = namaIkon.map((n) => renderToStaticMarkup(<Ikon nama={n} />));
    expect(new Set(lukisan).size).toBe(namaIkon.length);
  });
});

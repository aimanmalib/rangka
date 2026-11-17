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
});

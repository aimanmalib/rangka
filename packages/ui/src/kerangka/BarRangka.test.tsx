import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BarRangka from "./BarRangka";

describe("BarRangka", () => {
  it("renders no <img> when the logo is empty", () => {
    const html = renderToStaticMarkup(<BarRangka namaOrg="Org-Ujian" logo="" />);
    expect(html).not.toContain("<img");
    expect(html).toContain("Org-Ujian");
  });

  it("renders an <img> when a logo is given", () => {
    const html = renderToStaticMarkup(<BarRangka namaOrg="Org-Ujian" logo="https://contoh.invalid/l.png" />);
    expect(html).toContain("<img");
  });

  it("renders its children in the right-hand slot", () => {
    const html = renderToStaticMarkup(
      <BarRangka namaOrg="" logo="">
        <span data-ujian="slot">Anak-Ujian</span>
      </BarRangka>,
    );
    expect(html).toContain("Anak-Ujian");
  });
});

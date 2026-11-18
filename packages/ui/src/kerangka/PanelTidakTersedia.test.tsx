import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PanelTidakTersedia, { kelasPautan } from "./PanelTidakTersedia";

function render() {
  return renderToStaticMarkup(
    <PanelTidakTersedia
      garis="Garis-Ujian"
      tajuk="Tajuk-Ujian"
      teks="Teks-Ujian"
      pautan={
        <a href="/contoh" className={kelasPautan}>
          Pautan-Ujian
        </a>
      }
    />,
  );
}

describe("PanelTidakTersedia", () => {
  it("renders the h1 and the panel text", () => {
    const html = render();
    expect(html).toMatch(/<h1 id="tajuk-tidak-tersedia"[^>]*>Tajuk-Ujian<\/h1>/);
    expect(html).toContain("Teks-Ujian");
    expect(html).toContain("Garis-Ujian");
  });

  it("is a status region labelled by the h1", () => {
    const html = render();
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-labelledby="tajuk-tidak-tersedia"');
  });

  it("renders the link slot inside the panel", () => {
    const html = render();
    const panel = html.slice(html.indexOf('role="status"'));
    expect(panel).toContain('<a href="/contoh"');
    expect(panel).toContain("Pautan-Ujian");
  });

  it("exports a link class and renders no form or input", () => {
    expect(typeof kelasPautan).toBe("string");
    const html = render();
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PanelTiadaAkses from "./PanelTiadaAkses";

function render() {
  return renderToStaticMarkup(<PanelTiadaAkses garis="Garis-Ujian" tajuk="Tajuk-Ujian" teks="Teks-Ujian" />);
}

describe("PanelTiadaAkses", () => {
  it("renders the h1 and the panel text", () => {
    const html = render();
    expect(html).toMatch(/<h1 id="tajuk-tiada-akses"[^>]*>Tajuk-Ujian<\/h1>/);
    expect(html).toContain("Teks-Ujian");
    expect(html).toContain("Garis-Ujian");
  });

  it("is an alert labelled by the h1", () => {
    const html = render();
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-labelledby="tajuk-tiada-akses"');
  });

  it("renders no form, input or link", () => {
    const html = render();
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<a ");
  });

  it("renders the link slot inside the alert panel when given", () => {
    const html = renderToStaticMarkup(
      <PanelTiadaAkses garis="g" tajuk="t" teks="x" pautan={<a href="/pulang">Pulang-Ujian</a>} />,
    );
    expect(html).toMatch(/role="alert"[\s\S]*<a href="\/pulang">Pulang-Ujian<\/a>/);
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import KeadaanKosong from "./KeadaanKosong";
import KeadaanRalat from "./KeadaanRalat";

describe("KeadaanKosong", () => {
  it("renders the title only when nothing else is given", () => {
    const html = renderToStaticMarkup(<KeadaanKosong tajuk="Tajuk-Ujian" />);
    expect(html).toContain("Tajuk-Ujian");
    expect(html).not.toContain("<svg");
    expect(html).not.toContain('role="alert"');
  });

  it("renders text, action and a decorative icon when given", () => {
    const html = renderToStaticMarkup(
      <KeadaanKosong
        tajuk="T"
        teks="Teks-Ujian"
        tindakan={<button type="button">Tindakan-Ujian</button>}
        ikon="rumah"
      />,
    );
    expect(html).toContain("Teks-Ujian");
    expect(html).toContain("Tindakan-Ujian");
    expect(html).toMatch(/<svg [^>]*aria-hidden="true"/);
  });
});

describe("KeadaanRalat", () => {
  it("has role=alert and shows title, text and action", () => {
    const html = renderToStaticMarkup(
      <KeadaanRalat tajuk="Tajuk-Ujian" teks="Teks-Ujian" tindakan={<span>Tindakan-Ujian</span>} />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Tajuk-Ujian");
    expect(html).toContain("Teks-Ujian");
    expect(html).toContain("Tindakan-Ujian");
  });

  it("has role=alert with the title only", () => {
    expect(renderToStaticMarkup(<KeadaanRalat tajuk="T" />)).toContain('role="alert"');
  });
});

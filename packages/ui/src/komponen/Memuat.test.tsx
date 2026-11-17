import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Memuat from "./Memuat";

describe("Memuat", () => {
  it("is a polite status region that contains the label text", () => {
    const html = renderToStaticMarkup(<Memuat label="Label-Ujian" />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Label-Ujian");
  });

  it("renders 3 hidden bars by default and the requested number otherwise", () => {
    expect(renderToStaticMarkup(<Memuat label="L" />).match(/aria-hidden="true"/g)).toHaveLength(3);
    expect(renderToStaticMarkup(<Memuat label="L" baris={5} />).match(/aria-hidden="true"/g)).toHaveLength(5);
  });

  it("always renders at least one bar", () => {
    expect(renderToStaticMarkup(<Memuat label="L" baris={0} />).match(/aria-hidden="true"/g)).toHaveLength(1);
  });
});

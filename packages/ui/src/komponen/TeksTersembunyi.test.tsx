import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import TeksTersembunyi from "./TeksTersembunyi";

describe("TeksTersembunyi", () => {
  it("renders its children inside a span, so screen readers still read them", () => {
    const html = renderToStaticMarkup(<TeksTersembunyi>Teks-Ujian</TeksTersembunyi>);
    expect(html).toMatch(/^<span class="[^"]*">Teks-Ujian<\/span>$/);
    expect(html).not.toContain("aria-hidden");
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Input from "./Input";
import Medan from "./Medan";

function render(props: { petunjuk?: string; ralat?: string; wajib?: boolean; tandaWajib?: string }) {
  return renderToStaticMarkup(
    <Medan id="f1" label="Label-Ujian" {...props}>
      {(atribut) => <Input {...atribut} />}
    </Medan>,
  );
}

describe("Medan", () => {
  it("renders the label tied to the control id", () => {
    const html = render({});
    expect(html).toContain('for="f1"');
    expect(html).toContain("Label-Ujian");
    expect(html).toContain('id="f1"');
  });

  it("renders the error paragraph with id <id>-ralat only when ralat is given", () => {
    expect(render({})).not.toContain("f1-ralat");
    const html = render({ ralat: "Ralat-Ujian" });
    expect(html).toMatch(/<p id="f1-ralat"[^>]*>Ralat-Ujian<\/p>/);
    expect(html).toContain('aria-invalid="true"');
  });

  it("renders the hint paragraph and links the control to hint then error", () => {
    const html = render({ petunjuk: "Petunjuk-Ujian", ralat: "Ralat-Ujian" });
    expect(html).toMatch(/<p id="f1-petunjuk"[^>]*>Petunjuk-Ujian<\/p>/);
    expect(html).toContain('aria-describedby="f1-petunjuk f1-ralat"');
  });

  it("shows the required marker only when wajib is set", () => {
    expect(render({ tandaWajib: "Tanda-Ujian" })).not.toContain("Tanda-Ujian");
    const html = render({ wajib: true, tandaWajib: "Tanda-Ujian" });
    expect(html).toContain("Tanda-Ujian");
    expect(html).toContain("required");
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Butang from "./Butang";

describe("Butang", () => {
  it("defaults to type=button and is neither disabled nor busy", () => {
    const html = renderToStaticMarkup(<Butang>Label-Ujian</Butang>);
    expect(html).toContain('type="button"');
    expect(html).toContain("Label-Ujian");
    expect(html).not.toContain("disabled");
    expect(html).not.toContain("aria-busy");
  });

  it("passes type=submit through", () => {
    expect(renderToStaticMarkup(<Butang type="submit">X</Butang>)).toContain('type="submit"');
  });

  it("when sedang: disabled, aria-busy and shows labelSedang", () => {
    const html = renderToStaticMarkup(
      <Butang sedang labelSedang="Sedang-Ujian">
        Label-Ujian
      </Butang>,
    );
    expect(html).toContain("disabled");
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Sedang-Ujian");
  });

  it("when sedang without labelSedang: still disabled and busy, keeps its children", () => {
    const html = renderToStaticMarkup(<Butang sedang>Label-Ujian</Butang>);
    expect(html).toContain("disabled");
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Label-Ujian");
  });

  it("respects an explicit disabled", () => {
    expect(renderToStaticMarkup(<Butang disabled>X</Butang>)).toContain("disabled");
  });
});

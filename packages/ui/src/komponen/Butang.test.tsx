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

  it("jenis=bahayaPenuh renders its own class, and follows the disabled and busy rules", () => {
    const biasa = renderToStaticMarkup(<Butang jenis="bahayaPenuh">X</Butang>);
    expect(biasa).toContain("bahayaPenuh");
    expect(biasa).not.toContain("disabled");
    expect(biasa).not.toContain("aria-busy");
    const sibuk = renderToStaticMarkup(
      <Butang jenis="bahayaPenuh" sedang labelSedang="Sedang-Ujian">
        X
      </Butang>,
    );
    expect(sibuk).toContain("bahayaPenuh");
    expect(sibuk).toContain("disabled");
    expect(sibuk).toContain('aria-busy="true"');
    expect(
      renderToStaticMarkup(
        <Butang jenis="bahayaPenuh" disabled>
          X
        </Butang>,
      ),
    ).toContain("disabled");
  });

  it("respects an explicit disabled", () => {
    expect(renderToStaticMarkup(<Butang disabled>X</Butang>)).toContain("disabled");
  });
});

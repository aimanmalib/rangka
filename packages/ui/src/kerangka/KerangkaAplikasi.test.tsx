import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import KerangkaAplikasi from "./KerangkaAplikasi";

function render(warna?: string, nav?: string, lebarPenuh?: boolean) {
  return renderToStaticMarkup(
    <KerangkaAplikasi
      warna={warna}
      bar={<header>Bar-Ujian</header>}
      nav={nav === undefined ? undefined : <nav>{nav}</nav>}
      lebarPenuh={lebarPenuh}
    >
      <main>Isi-Ujian</main>
    </KerangkaAplikasi>,
  );
}

describe("KerangkaAplikasi", () => {
  it("sets --papan for a valid colour", () => {
    expect(render("#1F3A33")).toMatch(/style="[^"]*--papan:\s*#1F3A33/i);
  });

  it("darkens a colour that fails the --pensel contrast ratio into a valid --papan", () => {
    const html = render("#336699");
    const nilai = /--papan:\s*(#[0-9a-fA-F]{6})(?![0-9a-fA-F])/.exec(html)?.[1];
    expect(nilai).toBeDefined();
    expect(nilai?.toLowerCase()).not.toBe("#336699");
  });

  it.each(["red", "#12", "url(x)", "#fff;background:red"])("sets no style for %j", (w) => {
    const html = render(w);
    expect(html).not.toContain("--papan");
    expect(html).not.toContain("style=");
  });

  it("renders bar and children, with nav only when given", () => {
    const tanpaNav = render();
    expect(tanpaNav).toContain("Bar-Ujian");
    expect(tanpaNav).toContain("Isi-Ujian");
    expect(tanpaNav).not.toContain("<nav");
    expect(render(undefined, "Nav-Ujian")).toContain("Nav-Ujian");
  });

  describe("lebarPenuh", () => {
    it("adds the full-width class to the content column only when true", () => {
      expect(render(undefined, "Nav-Ujian", true)).toMatch(/class="[^"]*kandunganPenuh[^"]*"/);
      expect(render(undefined, "Nav-Ujian", true)).toMatch(/class="[^"]*kandungan[^"]*"/);
    });

    it("is absent by default and when false", () => {
      expect(render(undefined, "Nav-Ujian")).not.toContain("kandunganPenuh");
      expect(render(undefined, "Nav-Ujian", false)).not.toContain("kandunganPenuh");
    });

    it("has no effect without nav (no content column exists)", () => {
      const html = render(undefined, undefined, true);
      expect(html).not.toContain("kandunganPenuh");
      expect(html).toContain("Isi-Ujian");
    });
  });
});

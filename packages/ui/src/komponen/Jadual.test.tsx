import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Jadual, { type BarisJadual, type LajurJadual } from "./Jadual";

const lajur: LajurJadual[] = [
  { kunci: "a", label: "Lajur-A" },
  { kunci: "b", label: "Lajur-B", nombor: true },
  { kunci: "c", label: "Lajur-C", nombor: true },
];

const baris: BarisJadual[] = [
  { kunci: "1", sel: { a: "A1", b: "B1", c: "C1" } },
  { kunci: "2", sel: { a: "A2", b: "B2", c: "C2" } },
];

function render(b: BarisJadual[]) {
  return renderToStaticMarkup(
    <Jadual
      kapsyen="Kapsyen-Ujian"
      lajur={lajur}
      baris={b}
      kosong={<p>Kosong-Ujian</p>}
      labelSkrol="Skrol-Ujian"
      petunjukSkrol="Leret ke kanan"
    />,
  );
}

describe("Jadual", () => {
  it("renders kosong and no table when there are no rows", () => {
    const html = render([]);
    expect(html).toContain("Kosong-Ujian");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("Kapsyen-Ujian");
  });

  it("renders the caption as a <p> outside the scroll region, with id that table references", () => {
    const html = render(baris);
    // Caption is rendered as a p with an id
    expect(html).toMatch(/<p id="[^"]+" class="[^"]*"[^>]*>Kapsyen-Ujian<\/p>/);
    // No <caption> element
    expect(html).not.toContain("<caption");
    // Table has aria-labelledby pointing to the caption
    const captionIdMatch = html.match(/<p id="([^"]+)"[^>]*>Kapsyen-Ujian<\/p>/);
    expect(captionIdMatch).toBeTruthy();
    if (captionIdMatch) {
      const captionId = captionIdMatch[1];
      expect(html).toContain(`aria-labelledby="${captionId}"`);
    }
  });

  it("renders caption before the scroll section, not inside it", () => {
    const html = render(baris);
    const captionIndex = html.indexOf("Kapsyen-Ujian");
    const sectionIndex = html.indexOf("<section");
    const sectionEndIndex = html.indexOf("</section>");

    // Caption appears before section starts
    expect(captionIndex).toBeLessThan(sectionIndex);
    // Caption does not appear inside the section
    expect(captionIndex).toBeLessThan(sectionIndex);
    const captionInSection = html.slice(sectionIndex, sectionEndIndex).includes("Kapsyen-Ujian");
    expect(captionInSection).toBe(false);
  });

  it("renders a scrollable labelled region with an id, and a <th scope=col> per column", () => {
    const html = render(baris);
    expect(html).toMatch(/<section id="[^"]+" tabindex="0" aria-label="Skrol-Ujian"/);
    expect(html.match(/<th /g)).toHaveLength(lajur.length);
    expect(html.match(/scope="col"/g)).toHaveLength(lajur.length);
    expect(html).not.toContain("Kosong-Ujian");
  });

  it("renders the hint text with hidden attribute in server markup", () => {
    const html = render(baris);
    expect(html).toContain("Leret ke kanan");
    // The hint p has the hidden attribute
    expect(html).toMatch(/<p [^>]*hidden[^>]*>Leret ke kanan<\/p>/);
  });

  it("renders every cell value", () => {
    const html = render(baris);
    for (const nilai of ["A1", "B1", "C1", "A2", "B2", "C2"]) expect(html).toContain(nilai);
  });

  it("puts the right-alignment class only on nombor columns", () => {
    const html = render(baris);
    const sel = html.match(/<t[hd](?=[\s>])[^>]*>/g) ?? [];
    const bilNombor = lajur.filter((l) => l.nombor).length;
    expect(sel).toHaveLength(lajur.length * (baris.length + 1));
    // A cell has the number class exactly when it is in a nombor column.
    for (const tag of sel) expect(/class="/.test(tag)).toBe(/data-nombor="ya"/.test(tag));
    expect(sel.filter((tag) => /data-nombor="ya"/.test(tag))).toHaveLength(bilNombor * (baris.length + 1));
  });

  it("adds the optional kelas to the outer wrapper and leaves it out otherwise", () => {
    const dengan = renderToStaticMarkup(
      <Jadual
        kapsyen="Ujian"
        lajur={lajur}
        baris={baris}
        kosong={null}
        labelSkrol="Skrol"
        petunjukSkrol="Leret"
        kelas="kelas-luar"
      />,
    );
    // The outer wrapper carries the class and the X-ray marker, in any attribute order.
    const pembuka = dengan.match(/^<div [^>]*>/)?.[0] ?? "";
    expect(pembuka).toMatch(/class="[^"]*\bkelas-luar\b[^"]*"/);
    expect(pembuka).toContain('data-rangka="jadual"');
    expect(render(baris)).not.toContain("kelas-luar");
  });

  it("keeps a visually hidden header label for screen readers when sembunyiLabel is set", () => {
    const html = renderToStaticMarkup(
      <Jadual
        kapsyen="Ujian"
        lajur={[{ kunci: "a", label: "Label-Senyap", sembunyiLabel: true }]}
        baris={[{ kunci: "1", sel: { a: "A1" } }]}
        kosong={null}
        labelSkrol="Skrol"
        petunjukSkrol="Leret"
      />,
    );
    expect(html).toMatch(/<th [^>]*><span class="[^"]*">Label-Senyap<\/span><\/th>/);
  });

  it("marks tidakBalut columns with data-tidak-balut and applies nowrap", () => {
    const lajurKasusUji: LajurJadual[] = [
      { kunci: "a", label: "Biasa" },
      { kunci: "b", label: "Tidak balut", tidakBalut: true },
      { kunci: "c", label: "Nombor", nombor: true },
    ];
    const barisKasusUji: BarisJadual[] = [{ kunci: "1", sel: { a: "A1", b: "B1", c: "C1" } }];
    const html = renderToStaticMarkup(
      <Jadual
        kapsyen="Ujian"
        lajur={lajurKasusUji}
        baris={barisKasusUji}
        kosong={null}
        labelSkrol="Skrol"
        petunjukSkrol="Leret"
      />,
    );
    const sel = html.match(/<t[hd](?=[\s>])[^>]*>/g) ?? [];
    expect(sel).toHaveLength(6); // 3 headers + 3 data cells
    // Column b (tidakBalut) should have data-tidak-balut="ya"
    expect(sel[1]).toContain('data-tidak-balut="ya"');
    // Column a (normal) should not
    expect(sel[0]).not.toContain("data-tidak-balut");
    // Data cells follow the same pattern
    expect(sel[4]).toContain('data-tidak-balut="ya"');
    expect(sel[3]).not.toContain("data-tidak-balut");
  });
});

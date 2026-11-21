import { pautanLaporan } from "@rangka/teras";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import KepalaLaporan, { type KunciKepalaLaporan } from "./KepalaLaporan";
import type { PautanTempoh } from "./PemilihTempoh";

// Fake link: an <a> carrying the props it gets.
const Pautan: PautanTempoh = (props) => <a {...props} />;

const teksKunci: Record<KunciKepalaLaporan, string> = {
  garis: "Teks-Garis",
  tajuk: "Teks-Tajuk",
  tempohLabel: "Nama-nav",
  sebelum: "Label-Sebelum",
  selepas: "Label-Selepas",
  minggu: "Label-Minggu",
  bulan: "Label-Bulan",
};

const slug = "org-ujian";
const tarikh = "2026-11-18";
const sebelum = { dari: "2026-11-09", hingga: "2026-11-15" };
const selepas = { dari: "2026-11-23", hingga: "2026-11-29" };

function lukis(
  opsyen: { sebelum?: typeof sebelum | null; selepas?: typeof selepas | null; jenis?: "minggu" | "bulan" } = {},
) {
  return renderToStaticMarkup(
    <KepalaLaporan
      teks={(kunci) => teksKunci[kunci]}
      kelasTajuk="kelas-tajuk"
      Pautan={Pautan}
      slug={slug}
      tempoh={{
        jenis: opsyen.jenis ?? "minggu",
        tarikh,
        sebelum: opsyen.sebelum === undefined ? sebelum : opsyen.sebelum,
        selepas: opsyen.selepas === undefined ? selepas : opsyen.selepas,
        teks: "Teks-Tempoh",
      }}
    />,
  );
}

const href = (h: string) => h.replaceAll("&", "&amp;");

describe("KepalaLaporan", () => {
  it("renders the line label and the h1 with the given class", () => {
    const html = lukis();
    expect(html).toContain("Teks-Garis");
    const h1 = html.match(/<h1 [^>]*>Teks-Tajuk<\/h1>/)?.[0] ?? "";
    expect(h1).toMatch(/class="kelas-tajuk"/);
    expect(h1).toContain('data-rangka="laporan"');
  });

  it("marks only the current kind with aria-current and links each kind to the same date", () => {
    const html = lukis({ jenis: "bulan" });
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain(`href="${href(pautanLaporan(slug, "minggu", tarikh))}"`);
    expect(html).toContain(`href="${href(pautanLaporan(slug, "bulan", tarikh))}"`);
    const semasa = html.match(/<a [^>]*aria-current="page"[^>]*>/)?.[0] ?? "";
    expect(semasa).toContain(href(pautanLaporan(slug, "bulan", tarikh)));
  });

  it("builds previous and next from the start of that period and the current kind", () => {
    const html = lukis();
    expect(html).toContain(`href="${href(pautanLaporan(slug, "minggu", sebelum.dari))}"`);
    expect(html).toContain(`href="${href(pautanLaporan(slug, "minggu", selepas.dari))}"`);
    expect(html).toContain("Teks-Tempoh");
  });

  it("renders a null end as a disabled span without a link", () => {
    const html = lukis({ sebelum: null });
    expect(html).not.toContain('rel="prev"');
    expect(html).toContain('rel="next"');
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1);
    const habis = lukis({ sebelum: null, selepas: null });
    expect(habis).not.toContain("rel=");
  });
});

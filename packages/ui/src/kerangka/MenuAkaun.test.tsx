import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MenuAkaun from "./MenuAkaun";

const teks = { menu: "Menu-Ujian", keluar: "Keluar-Ujian", keluarSedang: "Sedang-Ujian", ralatKeluar: "Ralat-Ujian" };
const onKeluar = async () => true;

describe("MenuAkaun", () => {
  it("has the summary hook and the menu aria-label", () => {
    const html = renderToStaticMarkup(<MenuAkaun nama="N" emel="e@contoh.invalid" teks={teks} onKeluar={onKeluar} />);
    expect(html).toMatch(/<summary[^>]*data-ujian="menu-buka"/);
    expect(html).toMatch(/<summary[^>]*aria-label="Menu-Ujian"/);
    expect(html).toContain("Keluar-Ujian");
  });

  it("shows name and e-mail, and no error line at first", () => {
    const html = renderToStaticMarkup(
      <MenuAkaun nama="Nama-Ujian" emel="e@contoh.invalid" teks={teks} onKeluar={onKeluar} />,
    );
    expect(html).toContain("Nama-Ujian");
    expect(html).toContain("e@contoh.invalid");
    expect(html).not.toContain("Ralat-Ujian");
    expect(html).not.toContain('role="alert"');
  });

  it("shows the role label only when labelPeranan is given", () => {
    const tanpa = renderToStaticMarkup(<MenuAkaun nama="N" emel="e" teks={teks} onKeluar={onKeluar} />);
    const dengan = renderToStaticMarkup(
      <MenuAkaun nama="N" emel="e" labelPeranan="Peranan-Ujian" teks={teks} onKeluar={onKeluar} />,
    );
    expect(tanpa).not.toContain("Peranan-Ujian");
    expect(dengan).toContain("Peranan-Ujian");
  });
});

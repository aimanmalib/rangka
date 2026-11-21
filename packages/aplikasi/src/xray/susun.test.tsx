import en from "@rangka/teras/mesej/en.json" with { type: "json" };
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { bacaSumber, type ElemenBertanda } from "./baca";
import LapisanXRay from "./LapisanXRay";
import RingkasanXRay from "./RingkasanXRay";
import { jalurBingkai, kotakTampak, susunLapisan, tandaTangan } from "./susun";
import { ButangTogol } from "./TogolXRay";
import XRay from "./XRay";

// A jsdom-free fixture: the page is a list of fake elements that answer what bacaSumber asks of a DOM element.
interface Palsu extends ElemenBertanda {
  parentElement: Palsu | null;
  latar: string;
}
function palsu(
  kunci: string,
  rect: { left: number; top: number; width: number; height: number },
  latar: string,
  ibu: Palsu | null = null,
): Palsu {
  return {
    getAttribute: (nama) => (nama === "data-rangka" ? kunci : null),
    getBoundingClientRect: () => rect,
    parentElement: ibu,
    latar,
  };
}
const bacaLatar = (el: Palsu) => el.latar;

const vp = { lebar: 390, tinggi: 800 };
const gelap = palsu("bar", { left: 0, top: 0, width: 390, height: 56 }, "rgb(31, 58, 51)");
const halaman = [
  gelap,
  palsu("bahasa", { left: 250, top: 6, width: 90, height: 44 }, "rgba(0, 0, 0, 0)", gelap),
  palsu("masuk", { left: 16, top: 120, width: 358, height: 300 }, "rgba(0, 0, 0, 0)"),
  palsu("jadual", { left: 16, top: 900, width: 358, height: 200 }, "rgba(0, 0, 0, 0)"), // below the fold
  palsu("akses", { left: 0, top: 0, width: 0, height: 0 }, "rgba(0, 0, 0, 0)"), // display: none
];
const susun = () =>
  susunLapisan({
    sumber: bacaSumber({ querySelectorAll: () => halaman }, bacaLatar),
    vp,
    varianUntuk: (kunci) => [`rangka · ${kunci}`],
    pendekUntuk: (kunci) => `rangka · ${kunci}`,
    ukurLebar: (teks) => teks.length * 7,
    gayaUntuk: (g) => (g ? "gelap" : "terang"),
    ringkasan: null,
  });

describe("bacaSumber", () => {
  it("reads every marked element with its key, box and surface", () => {
    const sumber = bacaSumber({ querySelectorAll: () => halaman }, bacaLatar);
    expect(sumber.map((s) => s.kunci)).toEqual(["bar", "bahasa", "masuk", "jadual", "akses"]);
    expect(sumber.map((s) => s.permukaanGelap)).toEqual([true, true, false, false, false]);
  });
});

describe("kotakTampak", () => {
  it("drops empty boxes and boxes outside the viewport", () => {
    const kunci = kotakTampak(bacaSumber({ querySelectorAll: () => halaman }, bacaLatar), vp).map((s) => s.kunci);
    expect(kunci).toEqual(["bar", "bahasa", "masuk"]);
  });
});

describe("jalurBingkai", () => {
  it("draws four 1 px edges and a corner tick pair at each corner, on half pixels", () => {
    const d = jalurBingkai({ left: 10, top: 20, width: 100, height: 50 });
    expect(d.match(/M/g)).toHaveLength(4 + 4 * 2);
    expect(d.startsWith("M10.5 20.5H109.5")).toBe(true);
    expect(d).toContain("M6.5 20.5H14.5"); // horizontal tick through the top-left corner
    expect(d).toContain("M10.5 16.5V24.5"); // vertical tick through the top-left corner
  });
});

describe("LapisanXRay", () => {
  it("renders one aria-hidden overlay with a frame and a label per visible marked element", () => {
    const item = susun();
    const html = renderToStaticMarkup(<LapisanXRay item={item} lukis={false} />);
    expect(html.match(/data-xray-lapisan/g)).toHaveLength(1);
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/data-xray-label/g)).toHaveLength(3);
    expect(html.match(/<path /g)).toHaveLength(3);
    for (const kunci of ["bar", "bahasa", "masuk"]) expect(html).toContain(`rangka · ${kunci}`);
    expect(html).not.toContain("rangka · jadual");
  });

  it("tags every frame and every label with the region key (data-xray-kunci), for the browser check", () => {
    const item = susun();
    expect(item.map((i) => i.kunci)).toEqual(["bar", "bahasa", "masuk"]);
    const html = renderToStaticMarkup(<LapisanXRay item={item} lukis={false} />);
    for (const kunci of ["bar", "bahasa", "masuk"]) {
      expect(html.match(new RegExp(`<path [^>]*data-xray-kunci="${kunci}"`, "g"))).toHaveLength(1);
      const label = new RegExp(`<span [^>]*data-xray-label=""[^>]*data-xray-kunci="${kunci}"`, "g");
      expect(html.match(label)).toHaveLength(1);
    }
  });

  it("uses the inverted label on the dark bar and the plain one on the page", () => {
    expect(susun().map((i) => i.label?.gaya)).toEqual(["gelap", "gelap", "terang"]);
  });

  it("keeps every label inside the viewport", () => {
    for (const i of susun()) {
      expect(i.label?.kiri).toBeGreaterThanOrEqual(4);
      expect((i.label?.kiri ?? 0) + (i.label?.lebar ?? 0)).toBeLessThanOrEqual(vp.lebar - 4);
    }
  });

  it("draws the lines only on the turn-on pass, and never uses a blur or backdrop filter", () => {
    const html = renderToStaticMarkup(<LapisanXRay item={susun()} lukis />);
    expect(html).toMatch(/class="[^"]*lukis/);
    expect(html).not.toMatch(/blur|backdrop/);
    expect(renderToStaticMarkup(<LapisanXRay item={susun()} lukis={false} />)).not.toContain("lukis");
  });

  it("renders an empty layer for no items", () => {
    const html = renderToStaticMarkup(<LapisanXRay item={[]} lukis={false} />);
    expect(html).not.toContain("data-xray-label");
  });

  it("draws the frame without a label span when no label fits", () => {
    const tanpa = susun().map((i, n) => (n === 1 ? { ...i, label: null } : i));
    const html = renderToStaticMarkup(<LapisanXRay item={tanpa} lukis={false} />);
    expect(html.match(/<path /g)).toHaveLength(3);
    expect(html.match(/data-xray-label/g)).toHaveLength(2);
  });
});

describe("tandaTangan", () => {
  it("is equal for equal layouts and differs when a label moves or disappears", () => {
    expect(tandaTangan(susun())).toBe(tandaTangan(susun()));
    const lain = susun().map((i, n) =>
      n === 0 && i.label ? { ...i, label: { ...i.label, atas: i.label.atas + 1 } } : i,
    );
    expect(tandaTangan(lain)).not.toBe(tandaTangan(susun()));
    const tanpa = susun().map((i, n) => (n === 0 ? { ...i, label: null } : i));
    expect(tandaTangan(tanpa)).not.toBe(tandaTangan(susun()));
  });
});

describe("RingkasanXRay", () => {
  const props = {
    ringkas: "rangka 53 % · tempah 47 %",
    teks: "TEKS PENUH",
    nota: "NOTA",
    baris: "12 936 baris kod",
    rangka: { nilai: "53 %", nama: "rangka" },
    aplikasi: { nilai: "47 %", nama: "tempah" },
    peratusRangka: 53,
  };
  const html = renderToStaticMarkup(<RingkasanXRay {...props} />);

  it("is one status region with every variant of the text and the share bar", () => {
    expect(html.match(/role="status"/g)).toHaveLength(1);
    for (const teks of ["rangka 53 % · tempah 47 %", "TEKS PENUH", "NOTA", "12 936 baris kod", "53 %", "47 %"]) {
      expect(html).toContain(teks);
    }
    expect(html).toContain("width:53%");
  });

  it("hides the visual copies from screen readers, so only the sentence and the note are read", () => {
    const tersembunyi = html.match(/<p [^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/p>/g) ?? [];
    expect(tersembunyi).toHaveLength(3); // compact line, big figures, line count
    expect(tersembunyi.join("")).not.toContain("TEKS PENUH");
    expect(tersembunyi.join("")).not.toContain("NOTA");
    expect(html).toMatch(/<p class="[^"]*teks[^"]*">TEKS PENUH<\/p>/);
  });
});

describe("ButangTogol", () => {
  it("is a button with aria-pressed that follows the state, a visible label and a decorative icon", () => {
    const mati = renderToStaticMarkup(<ButangTogol hidup={false} label="X-ray" onTogol={() => {}} />);
    const hidup = renderToStaticMarkup(<ButangTogol hidup label="X-ray" onTogol={() => {}} />);
    expect(mati).toContain('aria-pressed="false"');
    expect(hidup).toContain('aria-pressed="true"');
    for (const html of [mati, hidup]) {
      expect(html).toContain('type="button"');
      expect(html).toContain("X-ray");
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain('stroke-width="1.75"');
    }
  });
});

describe("XRay when off", () => {
  it("renders nothing (off by default), with or without an app name", () => {
    for (const aplikasi of [undefined, "tempah", "hadir"] as const) {
      const html = renderToStaticMarkup(
        <NextIntlClientProvider locale="en" messages={en}>
          <XRay aplikasi={aplikasi} />
        </NextIntlClientProvider>,
      );
      expect(html).toBe("");
    }
  });
});

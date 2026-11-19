import { describe, expect, it } from "vitest";
import { type KonfigAplikasi, manifestDari, muatKonfig, pengepalaHttp } from "./konfig";

// Fixture: nilai rekaan, ujian tidak bergantung pada konfig sebenar mana-mana aplikasi.
function contoh(): Record<string, unknown> {
  return {
    nama: "contoh-ujian",
    lokaliti: { lalai: "ms" },
    pengepala: { noindex: true, cacheHtml: "private, no-cache" },
    pwa: {
      nama: "Contoh",
      namaPendek: "Cth",
      keterangan: { ms: "Keterangan BM", en: "English description" },
      warnaTema: "#112233",
      warnaLatar: "#FFFFFF",
    },
    tetapan: {},
  };
}

function ubah(sunting: (o: Record<string, unknown>) => void): unknown {
  const o = contoh();
  sunting(o);
  return o;
}

function pwaDari(o: Record<string, unknown>): Record<string, unknown> {
  return o.pwa as Record<string, unknown>;
}

describe("muatKonfig", () => {
  it("menerima objek yang sah, tetapan kosong dibenarkan", () => {
    const k = muatKonfig(contoh());
    expect(k.nama).toBe("contoh-ujian");
    expect(k.tetapan).toEqual({});
  });

  it("menolak warna yang salah dan menyebut medan", () => {
    const mentah = ubah((o) => {
      pwaDari(o).warnaTema = "merah";
    });
    expect(() => muatKonfig(mentah)).toThrow(/pwa\.warnaTema/);
  });

  it("menolak lokaliti lalai yang salah dan menyebut medan", () => {
    const mentah = ubah((o) => {
      o.lokaliti = { lalai: "fr" };
    });
    expect(() => muatKonfig(mentah)).toThrow(/lokaliti\.lalai/);
  });

  it("menolak pwa yang tiada dan menyebut medan", () => {
    const mentah = ubah((o) => {
      delete o.pwa;
    });
    expect(() => muatKonfig(mentah)).toThrow(/pwa/);
  });

  it("menolak nama yang bukan slug", () => {
    const mentah = ubah((o) => {
      o.nama = "Nama Salah";
    });
    expect(() => muatKonfig(mentah)).toThrow(/nama/);
  });

  it("menolak keterangan yang tiada satu lokaliti", () => {
    const mentah = ubah((o) => {
      pwaDari(o).keterangan = { ms: "sahaja" };
    });
    expect(() => muatKonfig(mentah)).toThrow(/pwa\.keterangan/);
  });
});

describe("pengepalaHttp", () => {
  it("noindex true: X-Robots-Tag pada /:path* dan Cache-Control pada laluan HTML", () => {
    const k = muatKonfig(contoh());
    const peraturan = pengepalaHttp(k);
    const robot = peraturan.find((p) => p.source === "/:path*");
    expect(robot?.headers).toEqual([{ key: "X-Robots-Tag", value: "noindex" }]);
    const cache = peraturan.find((p) => p.headers.some((h) => h.key === "Cache-Control"));
    expect(cache?.headers[0]?.value).toBe(k.pengepala.cacheHtml);
    expect(cache?.source).toBe("/((?!_next/|ikon/).*)");
  });

  it("noindex false: tiada X-Robots-Tag, Cache-Control kekal", () => {
    const asas = muatKonfig(contoh());
    const k: KonfigAplikasi = { ...asas, pengepala: { noindex: false, cacheHtml: "public, max-age=60" } };
    const peraturan = pengepalaHttp(k);
    expect(peraturan.some((p) => p.headers.some((h) => h.key === "X-Robots-Tag"))).toBe(false);
    expect(peraturan).toHaveLength(1);
    expect(peraturan[0]?.headers[0]?.value).toBe("public, max-age=60");
  });
});

describe("pengepalaHttp tanpaSimpan", () => {
  const denyut = "/:locale/o/:slug/sesi/:id/paparan/denyut";
  const tanpaLocale = "/o/:slug/sesi/:id/paparan/denyut";

  function denganTanpaSimpan(): KonfigAplikasi {
    const asas = muatKonfig(contoh());
    return { ...asas, pengepala: { ...asas.pengepala, tanpaSimpan: [denyut, tanpaLocale] } };
  }

  it("laluan tanpaSimpan: peraturan terakhir ialah no-store, selepas peraturan cacheHtml", () => {
    const k = denganTanpaSimpan();
    const peraturan = pengepalaHttp(k);
    for (const source of [denyut, tanpaLocale]) {
      const idx = peraturan.findIndex((p) => p.source === source);
      expect(idx).toBeGreaterThan(peraturan.findIndex((p) => p.source === "/((?!_next/|ikon/).*)"));
      expect(peraturan[idx]?.headers).toEqual([{ key: "Cache-Control", value: "no-store" }]);
    }
    expect(peraturan.at(-1)?.headers[0]?.value).toBe("no-store");
  });

  it("halaman biasa kekal cacheHtml dan tiada tanpaSimpan = tiada peraturan tambahan", () => {
    const k = denganTanpaSimpan();
    const html = pengepalaHttp(k).find((p) => p.source === "/((?!_next/|ikon/).*)");
    expect(html?.headers).toEqual([{ key: "Cache-Control", value: k.pengepala.cacheHtml }]);
    const sinaran = pengepalaHttp(muatKonfig(contoh()));
    expect(sinaran.filter((p) => p.headers.some((h) => h.value === "no-store"))).toEqual([]);
  });
});

describe("manifestDari", () => {
  it("memilih keterangan dalam lokaliti lalai", () => {
    const k = muatKonfig(contoh());
    expect(manifestDari(k).description).toBe(k.pwa.keterangan.ms);
    const en = manifestDari({ ...k, lokaliti: { lalai: "en" } });
    expect(en.description).toBe(k.pwa.keterangan.en);
  });

  it("mengisi medan manifest dan satu ikon SVG", () => {
    const k = muatKonfig(contoh());
    const m = manifestDari(k);
    expect(m).toMatchObject({
      name: k.pwa.nama,
      short_name: k.pwa.namaPendek,
      start_url: "/",
      display: "standalone",
      theme_color: k.pwa.warnaTema,
      background_color: k.pwa.warnaLatar,
    });
    expect(m.icons).toEqual([{ src: "/ikon/aplikasi.svg", sizes: "any", type: "image/svg+xml" }]);
  });
});

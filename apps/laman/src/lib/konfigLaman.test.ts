import peratus from "@rangka/aplikasi/xray/peratus.json" with { type: "json" };
import { lokaliti } from "@rangka/teras";
import { describe, expect, it } from "vitest";
import konfigMentah from "../../konfig.json" with { type: "json" };
import angka from "./angka.json" with { type: "json" };
import { urlVideo } from "./konfigJuri";
import {
  demoUntukLaman,
  type KonfigLaman,
  konfigLaman,
  lokalitiLalaiLaman,
  navigasiUntuk,
  pengepalaLaman,
  pilihanAngka,
  sahkanKonfigLaman,
  urlAsasTempah,
  urlDemoLaman,
  urlTetapanTempah,
} from "./konfigLaman";

// Fixture sendiri; bukan nilai konfig pemilik.
// Own fixture; not the owner's config values.
function fixture(ubah: { lalai?: string; noindex?: boolean; cache?: string } = {}): KonfigLaman {
  return {
    audit: { had: 5 },
    papan: { hadAudit: 3 },
    navigasi: [
      { kunci: "satu", laluan: "", ikon: "rumah", peranan: ["pentadbir", "staf", "pengguna"] },
      { kunci: "dua", laluan: "/dua", ikon: "gear", peranan: ["pentadbir"] },
    ],
    aplikasi: { tempah: { urlAsas: "https://tempah.example.test" } },
    demo: [
      { kunci: "ujianA", urlAsas: "https://a.example.test", sedia: true },
      { kunci: "ujianB", urlAsas: "https://b.example.test", sedia: false },
    ],
    produk: {
      laluan: "/gambar-ujian",
      akhiranTanpa: "-off",
      desktop: { muka: "wide", lebar: 300, tinggi: 200 },
      telefon: { muka: "tall", lebar: 100, tinggi: 250 },
    },
    resit: [
      { kunci: "satuAngka", sumber: "a/b/" },
      { kunci: "duaAngka", sumber: "a/c.tsv" },
    ],
    pautan: {
      repo: "https://a.example.test/r",
      lesen: "https://a.example.test/l",
      kiro: "https://a.example.test/k",
      sesi: "https://a.example.test/s",
    },
    lokaliti: { lalai: ubah.lalai ?? "ms" },
    perpuluhan: { kredit: 2 },
    video: { youtube: "" },
    pengepala: { noindex: ubah.noindex ?? false, cacheHtml: ubah.cache ?? "x-cache-fixture" },
    pwa: pwaFixture(),
  };
}

function pwaFixture(): KonfigLaman["pwa"] {
  return {
    nama: "Nama-Ujian",
    namaPendek: "Pendek-Ujian",
    keterangan: { ms: "Keterangan-ms", en: "Description-en" },
    warnaTema: "#102030",
    warnaLatar: "#fafafa",
  };
}

// Mentah dengan bahagian pwa diubah / raw input with the pwa section changed.
function pwa(ubah: Record<string, unknown>): Record<string, unknown> {
  return mentah({ pwa: { ...pwaFixture(), ...ubah } });
}

// Mentah sah yang boleh diubah satu medan sekali / valid raw input, one field tweaked at a time.
function mentah(ubah: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...structuredClone(fixture()), ...ubah };
}

function navigasi(...item: Record<string, unknown>[]): Record<string, unknown> {
  return mentah({ navigasi: item });
}

const itemSah = { kunci: "satu", laluan: "", ikon: "rumah", peranan: ["staf"] };

describe("konfigLaman (the shipped konfig.json)", () => {
  it("passes its own validation and has at least one navigation item", () => {
    expect(konfigLaman.navigasi.length).toBeGreaterThan(0);
    expect(konfigLaman.papan.hadAudit).toBeGreaterThan(0);
  });
});

describe("the shipped konfig.json, loaded through sahkanKonfigLaman", () => {
  it("keeps lokaliti.lalai and one resit entry per number shown on the page", () => {
    const hasil = sahkanKonfigLaman(konfigMentah);
    expect(hasil.lokaliti.lalai).toBe("en");
    // Resit.tsx shows every key of angka.json and of peratus.json, one row each.
    const kunciAngka = [...Object.keys(angka), ...Object.keys(peratus)].sort();
    expect(hasil.resit.map((r) => r.kunci).sort()).toEqual(kunciAngka);
  });
});

describe("sahkanKonfigLaman: produk and pautan", () => {
  it("keeps all three sections", () => {
    const hasil = sahkanKonfigLaman(mentah());
    expect(hasil.produk).toEqual(fixture().produk);
    expect(hasil.pautan).toEqual(fixture().pautan);
    expect(hasil.resit).toEqual(fixture().resit);
  });
  it("rejects a missing or bad resit", () => {
    expect(() => sahkanKonfigLaman(mentah({ resit: undefined }))).toThrow(/resit/);
    expect(() => sahkanKonfigLaman(mentah({ resit: [{ kunci: "x", sumber: "../a" }] }))).toThrow(/resit\[0\]\.sumber/);
  });
  it("rejects a missing or bad produk", () => {
    expect(() => sahkanKonfigLaman(mentah({ produk: undefined }))).toThrow(/produk/);
    expect(() => sahkanKonfigLaman(mentah({ produk: { ...fixture().produk, laluan: "x" } }))).toThrow(/produk\.laluan/);
  });
  it("rejects a missing or non-https pautan", () => {
    expect(() => sahkanKonfigLaman(mentah({ pautan: undefined }))).toThrow(/pautan/);
    expect(() => sahkanKonfigLaman(mentah({ pautan: { ...fixture().pautan, repo: "http://a.example.test" } }))).toThrow(
      /pautan\.repo/,
    );
  });
});

describe("sahkanKonfigLaman: papan.hadAudit", () => {
  it("accepts a positive integer", () => {
    expect(sahkanKonfigLaman(mentah({ papan: { hadAudit: 7 } })).papan.hadAudit).toBe(7);
  });
  it.each([0, -1, 2.5, "5", null])("rejects %j", (nilai) => {
    expect(() => sahkanKonfigLaman(mentah({ papan: { hadAudit: nilai } }))).toThrow(/papan\.hadAudit/);
  });
  it("rejects a missing papan section", () => {
    expect(() => sahkanKonfigLaman(mentah({ papan: undefined }))).toThrow(/papan\.hadAudit/);
  });
});

describe("sahkanKonfigLaman: navigasi", () => {
  it("accepts the root path and nested lowercase paths", () => {
    const hasil = sahkanKonfigLaman(navigasi(itemSah, { ...itemSah, kunci: "dua", laluan: "/a-b/c1" }));
    expect(hasil.navigasi.map((n) => n.laluan)).toEqual(["", "/a-b/c1"]);
  });
  it("rejects a missing or empty list", () => {
    expect(() => sahkanKonfigLaman(mentah({ navigasi: undefined }))).toThrow(/navigasi/);
    expect(() => sahkanKonfigLaman(navigasi())).toThrow(/non-empty/);
  });
  it("rejects a non-object item", () => {
    expect(() => sahkanKonfigLaman(mentah({ navigasi: ["tetapan"] }))).toThrow(/navigasi\[0\]/);
  });
  it.each(["", "1abc", "a b", "a.b"])("rejects kunci %j", (kunci) => {
    expect(() => sahkanKonfigLaman(navigasi({ ...itemSah, kunci }))).toThrow(/kunci/);
  });
  it("rejects duplicated kunci", () => {
    expect(() => sahkanKonfigLaman(navigasi(itemSah, { ...itemSah, laluan: "/x" }))).toThrow(/duplicated/);
  });
  it.each(["tetapan", "/", "/a/", "//a", "/A", "/a?b=1", "/a#b", "/a b"])("rejects laluan %j", (laluan) => {
    expect(() => sahkanKonfigLaman(navigasi({ ...itemSah, laluan }))).toThrow(/laluan/);
  });
  it("rejects an unknown icon", () => {
    expect(() => sahkanKonfigLaman(navigasi({ ...itemSah, ikon: "roket" }))).toThrow(/ikon/);
  });
  it.each([[[]], [["tuan"]], [["staf", "staf"]], ["staf"]])("rejects peranan %j", (peranan) => {
    expect(() => sahkanKonfigLaman(navigasi({ ...itemSah, peranan }))).toThrow(/peranan/);
  });
});

const demoSah = { kunci: "ujianA", urlAsas: "https://a.example.test", sedia: true };

function demo(...item: unknown[]): Record<string, unknown> {
  return mentah({ demo: item });
}

describe("sahkanKonfigLaman: demo", () => {
  it("accepts valid entries and keeps their order", () => {
    const hasil = sahkanKonfigLaman(demo(demoSah, { ...demoSah, kunci: "ujianB", sedia: false }));
    expect(hasil.demo).toEqual([demoSah, { ...demoSah, kunci: "ujianB", sedia: false }]);
  });
  it("rejects a missing or empty list", () => {
    expect(() => sahkanKonfigLaman(mentah({ demo: undefined }))).toThrow(/demo/);
    expect(() => sahkanKonfigLaman(demo())).toThrow(/non-empty/);
  });
  it("rejects a non-object item", () => {
    expect(() => sahkanKonfigLaman(demo("x"))).toThrow(/demo\[0\]/);
  });
  it.each(["", "1abc", "a b", "a.b", 3])("rejects kunci %j", (kunci) => {
    expect(() => sahkanKonfigLaman(demo({ ...demoSah, kunci }))).toThrow(/kunci/);
  });
  it("rejects duplicated kunci", () => {
    expect(() => sahkanKonfigLaman(demo(demoSah, { ...demoSah, urlAsas: "https://b.example.test" }))).toThrow(
      /duplicated/,
    );
  });
  it.each([
    "http://a.example.test",
    "a.example.test",
    "https://",
    "ftp://a.example.test",
    "https://a.example.test/en",
    "https://a.example.test/",
    "https://a.example.test?x=1",
    "",
    5,
    null,
  ])("rejects urlAsas %j", (urlAsas) => {
    expect(() => sahkanKonfigLaman(demo({ ...demoSah, urlAsas }))).toThrow(/demo\[0\]\.urlAsas.*origin without a path/);
  });
  it("rejects an entry that still has only the old url field", () => {
    expect(() => sahkanKonfigLaman(demo({ kunci: "ujianA", url: "https://a.example.test", sedia: true }))).toThrow(
      /urlAsas/,
    );
  });
  it.each(["true", 1, null, undefined])("rejects sedia %j", (sedia) => {
    expect(() => sahkanKonfigLaman(demo({ ...demoSah, sedia }))).toThrow(/sedia/);
  });
  it("demoUntukLaman returns the entries of the given config", () => {
    expect(demoUntukLaman(fixture()).map((d) => d.kunci)).toEqual(["ujianA", "ujianB"]);
  });
});

describe("urlDemoLaman", () => {
  it("links to the sign-in page of the app in the given locale", () => {
    expect(urlDemoLaman({ urlAsas: "https://a.example.test" }, "ms")).toBe("https://a.example.test/ms/masuk?demo=1");
    expect(urlDemoLaman({ urlAsas: "https://a.example.test" }, "en")).toBe("https://a.example.test/en/masuk?demo=1");
  });
  it("encodes the locale as one path segment", () => {
    expect(urlDemoLaman({ urlAsas: "https://a.example.test" }, "a/b")).toBe(
      "https://a.example.test/a%2Fb/masuk?demo=1",
    );
  });
  it("for the shipped config, every entry links to its own origin in every locale", () => {
    for (const d of konfigLaman.demo) {
      expect(typeof d.sedia).toBe("boolean");
      for (const l of lokaliti) {
        const url = urlDemoLaman(d, l);
        expect(url.startsWith(d.urlAsas)).toBe(true);
        expect(url.endsWith(`/${l}/masuk?demo=1`)).toBe(true);
      }
    }
  });
});

describe("sahkanKonfigLaman: aplikasi.tempah", () => {
  const buruk = ["http://a.example.test", "https://a.example.test/en", "https://a.example.test/", "a.example.test", ""];

  it("accepts an https origin", () => {
    expect(sahkanKonfigLaman(mentah()).aplikasi.tempah.urlAsas).toBe("https://tempah.example.test");
  });
  it.each([...buruk, 5, null])("rejects urlAsas %j", (urlAsas) => {
    const mentahBuruk = mentah({ aplikasi: { tempah: { urlAsas } } });
    expect(() => sahkanKonfigLaman(mentahBuruk)).toThrow(/aplikasi\.tempah\.urlAsas/);
  });
  it("rejects a missing section", () => {
    expect(() => sahkanKonfigLaman(mentah({ aplikasi: undefined }))).toThrow(/aplikasi\.tempah\.urlAsas/);
  });
  it("the shipped config has one", () => {
    expect(konfigLaman.aplikasi.tempah.urlAsas.startsWith("https://")).toBe(true);
  });
});

describe("urlAsasTempah and urlTetapanTempah", () => {
  const k = fixture();
  const rosak = ["localhost:3101", "http://localhost:3101/jalan", "ftp://x.test"];

  it("uses the config value when the variable is unset or blank", () => {
    expect(urlAsasTempah(k, {})).toBe("https://tempah.example.test");
    expect(urlAsasTempah(k, { RANGKA_URL_TEMPAH: "  " })).toBe("https://tempah.example.test");
  });
  it("lets RANGKA_URL_TEMPAH override it, without a trailing slash", () => {
    expect(urlAsasTempah(k, { RANGKA_URL_TEMPAH: "http://localhost:3101/" })).toBe("http://localhost:3101");
  });
  it.each(rosak)("throws on a malformed override %j", (nilai) => {
    expect(() => urlAsasTempah(k, { RANGKA_URL_TEMPAH: nilai })).toThrow(/RANGKA_URL_TEMPAH/);
  });
  it("builds the settings link of the organisation in the given locale", () => {
    expect(urlTetapanTempah("ms", "sekolah-satu", "https://t.example.test")).toBe(
      "https://t.example.test/ms/o/sekolah-satu/tetapan",
    );
  });
});

describe("sahkanKonfigLaman: pwa", () => {
  it("accepts a complete section and returns it unchanged", () => {
    expect(sahkanKonfigLaman(mentah()).pwa).toEqual(pwaFixture());
  });
  it("accepts 3- and 6-digit hex colours", () => {
    expect(sahkanKonfigLaman(pwa({ warnaTema: "#abc", warnaLatar: "#AABBCC" })).pwa.warnaTema).toBe("#abc");
  });
  it.each(["red", "#12", "#12345g", "#fff;background:red", "rgb(0,0,0)", "", 5, null])(
    "rejects warnaTema %j",
    (warnaTema) => {
      expect(() => sahkanKonfigLaman(pwa({ warnaTema }))).toThrow(/pwa\.warnaTema/);
    },
  );
  it("rejects a bad warnaLatar", () => {
    expect(() => sahkanKonfigLaman(pwa({ warnaLatar: "kapur" }))).toThrow(/pwa\.warnaLatar/);
  });
  it("rejects a missing locale in keterangan", () => {
    for (const lok of lokaliti) {
      const lain = { ...pwaFixture().keterangan, [lok]: undefined };
      expect(() => sahkanKonfigLaman(pwa({ keterangan: lain }))).toThrow(new RegExp(`pwa\\.keterangan\\.${lok}`));
    }
  });
  it("rejects an empty keterangan text and a non-object keterangan", () => {
    expect(() => sahkanKonfigLaman(pwa({ keterangan: { ms: "  ", en: "x" } }))).toThrow(/pwa\.keterangan\.ms/);
    expect(() => sahkanKonfigLaman(pwa({ keterangan: "x" }))).toThrow(/pwa\.keterangan/);
  });
  it.each(["nama", "namaPendek"])("rejects an empty or non-string %s", (medan) => {
    expect(() => sahkanKonfigLaman(pwa({ [medan]: "" }))).toThrow(new RegExp(`pwa\\.${medan}`));
    expect(() => sahkanKonfigLaman(pwa({ [medan]: 3 }))).toThrow(new RegExp(`pwa\\.${medan}`));
  });
  it("rejects a missing pwa section", () => {
    expect(() => sahkanKonfigLaman(mentah({ pwa: undefined }))).toThrow(/pwa/);
  });
});

describe("sahkanKonfigLaman: video.youtube", () => {
  const video = (youtube: unknown) => mentah({ video: { youtube } });

  it("accepts an empty value and then shows no link", () => {
    const hasil = sahkanKonfigLaman(video(""));
    expect(hasil.video.youtube).toBe("");
    expect(urlVideo(hasil.video)).toBeNull();
  });
  it("treats a blank value as empty", () => {
    expect(urlVideo(sahkanKonfigLaman(video("   ")).video)).toBeNull();
  });
  it.each([
    "https://www.youtube.com/watch?v=abc123",
    "https://youtu.be/abc123",
    "https://m.youtube.com/watch?v=abc123",
  ])("accepts %s and returns it as the link", (url) => {
    expect(urlVideo(sahkanKonfigLaman(video(url)).video)).toBe(url);
  });
  it.each([
    "http://www.youtube.com/watch?v=a",
    "https://vimeo.com/1",
    "https://youtube.com.evil.example.test/watch?v=a",
    "https://evil.example.test/?u=https://youtu.be/a",
    "javascript:alert(1)",
    "www.youtube.com/watch?v=a",
    5,
    null,
  ])("rejects %j", (url) => {
    expect(() => sahkanKonfigLaman(video(url))).toThrow(/video\.youtube/);
  });
  it("rejects a missing section", () => {
    expect(() => sahkanKonfigLaman(mentah({ video: undefined }))).toThrow(/video/);
  });
  it("the shipped config has the key", () => {
    expect(typeof konfigLaman.video.youtube).toBe("string");
  });
});

describe("pilihanAngka and sahkanKonfigLaman: perpuluhan", () => {
  const k = fixture();
  const pilih = (kunci: string) => pilihanAngka(kunci, k);

  it("a listed key shows its fixed decimals in en and ms", () => {
    expect(new Intl.NumberFormat("en", pilih("kredit")).format(1830.1)).toBe("1,830.10");
    expect(new Intl.NumberFormat("en", pilih("kredit")).format(12.5)).toBe("12.50");
    expect(new Intl.NumberFormat("ms", pilih("kredit")).format(1830.1)).toBe(
      new Intl.NumberFormat("ms", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(1830.1),
    );
    expect(new Intl.NumberFormat("ms", pilih("kredit")).format(1830.1)).toMatch(/[.,]10$/);
  });
  it("an unlisted key keeps the default options", () => {
    expect(pilih("sesiLog")).toEqual({ maximumFractionDigits: 2 });
    expect(new Intl.NumberFormat("en", pilih("sesiLog")).format(206)).toBe("206");
  });
  it("does not treat inherited object keys as listed", () => {
    expect(pilih("toString")).toEqual({ maximumFractionDigits: 2 });
  });
  it("reads the number of decimals from the config, not from the function", () => {
    expect(pilihanAngka("kredit", { perpuluhan: { kredit: 3 } })).toEqual({
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
    expect(sahkanKonfigLaman(mentah({ perpuluhan: { kredit: 1 } })).perpuluhan).toEqual({ kredit: 1 });
  });
  it("the shipped konfig.json lists kredit and the default options come from it", () => {
    const n = (konfigMentah as { perpuluhan: Record<string, number> }).perpuluhan.kredit;
    expect(konfigLaman.perpuluhan.kredit).toBe(n);
    expect(pilihanAngka("kredit")).toEqual({ minimumFractionDigits: n, maximumFractionDigits: n });
  });
  it.each([-1, 21, 1.5, "2", null])("rejects decimals %j", (nilai) => {
    expect(() => sahkanKonfigLaman(mentah({ perpuluhan: { kredit: nilai } }))).toThrow(/perpuluhan\.kredit/);
  });
  it("rejects a missing section and a bad key", () => {
    expect(() => sahkanKonfigLaman(mentah({ perpuluhan: undefined }))).toThrow(/perpuluhan/);
    expect(() => sahkanKonfigLaman(mentah({ perpuluhan: { "a b": 2 } }))).toThrow(/perpuluhan/);
  });
});

describe("navigasiUntuk", () => {
  it("keeps only the items whose roles include the given role, in config order", () => {
    expect(navigasiUntuk("pentadbir", fixture()).map((n) => n.kunci)).toEqual(["satu", "dua"]);
    expect(navigasiUntuk("staf", fixture()).map((n) => n.kunci)).toEqual(["satu"]);
  });
  it("returns [] when no item allows the role", () => {
    const k = fixture();
    k.navigasi = [{ kunci: "dua", laluan: "/dua", ikon: "gear", peranan: ["pentadbir"] }];
    expect(navigasiUntuk("pengguna", k)).toEqual([]);
  });
});

describe("lokalitiLalaiLaman", () => {
  it("returns a supported locale", () => {
    expect(lokalitiLalaiLaman(fixture({ lalai: "en" }))).toBe("en");
  });
  it("throws on an unsupported locale", () => {
    expect(() => lokalitiLalaiLaman(fixture({ lalai: "fr" }))).toThrow(/lokaliti\.lalai/);
  });
});

describe("pengepalaLaman", () => {
  it("omits X-Robots-Tag when noindex is false", () => {
    const r = pengepalaLaman(fixture({ noindex: false }));
    expect(r.some((x) => x.headers.some((h) => h.key === "X-Robots-Tag"))).toBe(false);
  });
  it("adds X-Robots-Tag for all paths when noindex is true", () => {
    const r = pengepalaLaman(fixture({ noindex: true }));
    const rule = r.find((x) => x.headers.some((h) => h.key === "X-Robots-Tag"));
    expect(rule?.source).toBe("/:path*");
    expect(rule?.headers[0]?.value).toBe("noindex, nofollow");
  });
  it("always sets Cache-Control from config on the HTML rule", () => {
    const r = pengepalaLaman(fixture({ cache: "x-cache-fixture" }));
    const rule = r.find((x) => x.headers.some((h) => h.key === "Cache-Control"));
    expect(rule?.headers[0]?.value).toBe("x-cache-fixture");
  });
  it("HTML rule matches pages but not assets or api", () => {
    const r = pengepalaLaman(fixture());
    const rule = r.find((x) => x.headers.some((h) => h.key === "Cache-Control"));
    const re = new RegExp(`^${rule?.source ?? ""}$`);
    for (const p of ["/", "/en", "/ms/o/demo/tetapan"]) expect(re.test(p)).toBe(true);
    for (const p of ["/_next/static/chunks/a.js", "/favicon.ico", "/api/auth/session"]) {
      expect(re.test(p)).toBe(false);
    }
  });
});

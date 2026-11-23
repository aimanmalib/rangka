// metadataAplikasi: the tab title and the meta description come from `aplikasi.nama` and `aplikasi.keterangan`
// of the request locale (Lighthouse SEO "meta-description"). The translator is mocked; the test checks which
// namespace, locale and keys are read, not any message text.

import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getTranslations: vi.fn(async (_op: { locale: string; namespace: string }) => (kunci: string) => `T:${kunci}`),
}));

// The module also loads fonts and the X-ray overlay, which need a Next runtime.
vi.mock("next/font/google", () => ({
  Atkinson_Hyperlegible: () => ({ variable: "" }),
  Bricolage_Grotesque: () => ({ variable: "" }),
}));
vi.mock("next/navigation", () => ({ notFound: vi.fn() }));
vi.mock("next-intl", () => ({ hasLocale: () => true, NextIntlClientProvider: () => null }));
vi.mock("next-intl/server", () => ({ getTranslations: m.getTranslations, setRequestLocale: vi.fn() }));
vi.mock("../xray/XRay", () => ({ default: () => null }));

import { metadataAplikasi } from "./LayoutLokaliti";

describe("metadataAplikasi", () => {
  it("returns title and description from the aplikasi namespace of the request locale", async () => {
    const hasil = await metadataAplikasi(Promise.resolve({ locale: "en" }), "/ikon/a.svg");
    expect(m.getTranslations).toHaveBeenCalledWith({ locale: "en", namespace: "aplikasi" });
    expect(hasil.title).toBe("T:nama");
    expect(hasil.description).toBe("T:keterangan");
    expect(hasil.icons).toEqual({ icon: "/ikon/a.svg" });
    expect(hasil.openGraph).toBeUndefined();
    expect(hasil.twitter).toBeUndefined();
    expect(hasil.metadataBase).toBeUndefined();
  });

  it("adds link-preview metadata when validated meta is given", async () => {
    const meta = { urlAsas: "https://contoh.example", kadOg: { lebar: 800, tinggi: 400, bajetKb: 100 } };
    const hasil = await metadataAplikasi(Promise.resolve({ locale: "en" }), "/ikon/a.svg", meta);
    expect(hasil.title).toBe("T:nama");
    expect(hasil.icons).toEqual({ icon: "/ikon/a.svg" });
    expect(new URL(String(hasil.metadataBase)).protocol).toBe("https:");
    expect(hasil.openGraph?.title).toBe("T:nama");
    expect(hasil.openGraph).toMatchObject({ images: [{ url: "/og/en.png" }] });
    expect(hasil.twitter).toMatchObject({ card: "summary_large_image" });
  });
});

import { describe, expect, it } from "vitest";
import { lokalOg, metadataKongsi, muatMeta } from "./metadataKongsi";

const sah = { urlAsas: "https://contoh.example", kadOg: { lebar: 800, tinggi: 400, bajetKb: 100 } };

describe("muatMeta", () => {
  it("accepts a valid block", () => {
    expect(muatMeta(sah)).toEqual(sah);
  });

  it.each([
    ["http origin", { ...sah, urlAsas: "http://contoh.example" }, "meta.urlAsas"],
    ["origin with a path", { ...sah, urlAsas: "https://contoh.example/a" }, "meta.urlAsas"],
    ["not a url", { ...sah, urlAsas: "contoh" }, "meta.urlAsas"],
    ["fractional width", { ...sah, kadOg: { ...sah.kadOg, lebar: 1.5 } }, "meta.kadOg.lebar"],
    ["zero budget", { ...sah, kadOg: { ...sah.kadOg, bajetKb: 0 } }, "meta.kadOg.bajetKb"],
    ["missing block", undefined, "meta:"],
  ])("rejects %s and names the field", (_nama, mentah, medan) => {
    expect(() => muatMeta(mentah)).toThrow(new RegExp(`^konfig\\.json: ${medan.replace(/\./g, "\\.")}`));
  });
});

describe("metadataKongsi", () => {
  const pilihan = { meta: sah, tajuk: "Tajuk", keterangan: "Ket", namaLaman: "Laman", altKad: "Alt" } as const;

  it.each(["ms", "en"] as const)("builds Open Graph and Twitter fields for %s", (lokaliti) => {
    const m = metadataKongsi({ ...pilihan, lokaliti });
    expect(new URL(String(m.metadataBase)).origin).toBe(sah.urlAsas);
    expect(m.alternates).toBeUndefined();
    expect(m.openGraph).toMatchObject({
      type: "website",
      title: "Tajuk",
      description: "Ket",
      url: `/${lokaliti}`,
      siteName: "Laman",
      locale: lokalOg[lokaliti],
    });
    expect(m.openGraph).toMatchObject({
      images: [
        { url: `/og/${lokaliti}.png`, width: sah.kadOg.lebar, height: sah.kadOg.tinggi, alt: "Alt", type: "image/png" },
      ],
    });
    expect(m.twitter).toMatchObject({ card: "summary_large_image", title: "Tajuk", images: [`/og/${lokaliti}.png`] });
  });

  it("keeps one Open Graph locale per skeleton locale", () => {
    expect(new Set(Object.values(lokalOg)).size).toBe(Object.keys(lokalOg).length);
  });
});

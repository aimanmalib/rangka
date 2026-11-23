// Link-preview metadata (Open Graph and Twitter card) for the public apps. Free of next/* runtime imports,
// so scripts and tests can use it. / Metadata pratonton pautan; tiada import runtime next/*.

import type { Lokaliti } from "@rangka/teras";
import type { Metadata } from "next";
import { z } from "zod";

/** `meta` block of `konfig.json`: the public https origin and the size and weight budget of the card image. */
export const skemaMeta = z.object({
  urlAsas: z
    .string()
    .url()
    .refine(
      (v) => /^https:\/\/[^/?#\s]+$/.test(v),
      "must be an https origin without a path, like https://contoh.example",
    ),
  kadOg: z.object({
    lebar: z.number().int().positive(),
    tinggi: z.number().int().positive(),
    bajetKb: z.number().int().positive(),
  }),
});

export type MetaKongsi = z.infer<typeof skemaMeta>;

/** Validate the raw `meta` block; throws a message that names the field. */
export function muatMeta(mentah: unknown): MetaKongsi {
  const hasil = skemaMeta.safeParse(mentah);
  if (hasil.success) return hasil.data;
  const isu = hasil.error.issues[0];
  const medan = isu === undefined || isu.path.length === 0 ? "meta" : `meta.${isu.path.join(".")}`;
  throw new Error(`konfig.json: ${medan}: ${isu?.message ?? "invalid"}`);
}

/** Open Graph locale of each skeleton locale. / Lokal Open Graph bagi setiap lokaliti rangka. */
export const lokalOg: Record<Lokaliti, string> = { ms: "ms_MY", en: "en_MY" };

export type PilihanMetadataKongsi = {
  meta: MetaKongsi;
  lokaliti: Lokaliti;
  tajuk: string;
  keterangan: string;
  namaLaman: string;
  altKad: string;
};

/** Open Graph and Twitter fields; relative URLs resolve against `metadataBase`. */
export function metadataKongsi({
  meta,
  lokaliti,
  tajuk,
  keterangan,
  namaLaman,
  altKad,
}: PilihanMetadataKongsi): Metadata {
  const urlKad = `/og/${lokaliti}.png`;
  return {
    metadataBase: new URL(meta.urlAsas),
    openGraph: {
      type: "website",
      title: tajuk,
      description: keterangan,
      url: `/${lokaliti}`,
      siteName: namaLaman,
      locale: lokalOg[lokaliti],
      images: [{ url: urlKad, width: meta.kadOg.lebar, height: meta.kadOg.tinggi, alt: altKad, type: "image/png" }],
    },
    twitter: { card: "summary_large_image", title: tajuk, description: keterangan, images: [urlKad] },
  };
}

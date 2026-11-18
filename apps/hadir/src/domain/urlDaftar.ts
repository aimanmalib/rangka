// QR target of the projector (R9, R7).

import { asalHttp } from "@rangka/teras";

/**
 * The check-in page of a sesi: `<origin>/o/<slug>/hadir/<id>`. Slug and id are percent-encoded. No locale prefix (the
 * router picks the scanner's language), no query, no fragment, never a kod. `urlAsas` must be an http(s) URL; only its
 * origin is used. Throws on a bad base, or on an empty or dot-segment slug or id (a browser would resolve those to a
 * different path). Serves R9.
 */
export function urlDaftarMasuk(urlAsas: string, slug: string, sesiId: string): string {
  for (const bahagian of [slug, sesiId]) {
    if (bahagian === "" || bahagian === "." || bahagian === "..") {
      throw new Error("urlDaftarMasuk: slug and id must not be empty or a dot segment");
    }
  }
  return `${asalHttp(urlAsas)}/o/${encodeURIComponent(slug)}/hadir/${encodeURIComponent(sesiId)}`;
}

// QR sign of a sumber (R14). Pure: builds the URL a scan opens.
// The matrix and the SVG drawing live in `@rangka/teras` (`matriksQr`, `svgQr`), and so does the origin check (`asalHttp`).

import { asalHttp } from "@rangka/teras";

/**
 * The organisation-scoped day-view URL of one sumber: `<origin>/o/<slug>?sumber=<id>`.
 * No locale prefix (the router picks the scanner's language and keeps the query), no other query key, no fragment,
 * nothing secret or personal. `urlAsas` is an http(s) origin; a trailing slash is dropped. Throws on anything else.
 */
export function urlQrSumber(urlAsas: string, slug: string, sumberId: string): string {
  return `${asalHttp(urlAsas)}/o/${encodeURIComponent(slug)}?sumber=${encodeURIComponent(sumberId)}`;
}

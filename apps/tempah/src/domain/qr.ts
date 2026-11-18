// QR sign of a sumber (R14). Pure: builds the URL a scan opens.
// The matrix and the SVG drawing live in `@rangka/teras` (`matriksQr`, `svgQr`).

/**
 * The organisation-scoped day-view URL of one sumber: `<origin>/o/<slug>?sumber=<id>`.
 * No locale prefix (the router picks the scanner's language and keeps the query), no other query key, no fragment,
 * nothing secret or personal. `urlAsas` is an http(s) origin; a trailing slash is dropped. Throws on anything else.
 */
export function urlQrSumber(urlAsas: string, slug: string, sumberId: string): string {
  const asas = new URL(urlAsas);
  if (asas.protocol !== "http:" && asas.protocol !== "https:") {
    throw new Error(`urlQrSumber: base URL must be http(s), got ${asas.protocol}`);
  }
  return `${asas.origin}/o/${encodeURIComponent(slug)}?sumber=${encodeURIComponent(sumberId)}`;
}

// URL helpers shared by the apps that build absolute links (QR targets). Pure and browser-safe.

/**
 * The origin (`scheme://host[:port]`) of an http(s) base URL. Any path, query, fragment or trailing slash is dropped.
 * Throws on a value that is not a URL or not http(s). Used for the QR targets of Tempah and Hadir (R14, R9).
 */
export function asalHttp(urlAsas: string): string {
  const asas = new URL(urlAsas);
  if (asas.protocol !== "http:" && asas.protocol !== "https:") {
    throw new Error(`asalHttp: base URL must be http(s), got ${asas.protocol}`);
  }
  return asas.origin;
}

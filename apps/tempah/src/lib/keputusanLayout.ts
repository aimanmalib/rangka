// Pure: maps the organisation context of a request to what the layout under /[locale]/o/[slug] must do.
// No Next, no DB. The layout performs the action (redirect, notFound, refusal panel or shell).

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";

export type KeputusanLayout =
  | { tindakan: "alih"; ke: string }
  | { tindakan: "tiada" }
  | { tindakan: "tolak" }
  | { tindakan: "tunjuk" };

/** Request header set by `proxy.ts`: the request path and query, so the layout can return the visitor to the same page. */
export const kepalaLaluan = "x-rangka-laluan";

/**
 * The path to come back to after sign-in. Only a same-origin path inside this organisation is kept:
 * `/<locale>/o/<slug>`, or that followed by `/…` or `?…`. Anything else (another slug, `//host`, `..` segments,
 * control characters or backslashes) is dropped and the organisation home is used.
 */
function laluanKembali(locale: string, slug: string, laluan: string | null | undefined): string {
  const asas = `/${locale}/o/${slug}`;
  if (typeof laluan !== "string") return asas;
  const sah = laluan === asas || laluan.startsWith(`${asas}/`) || laluan.startsWith(`${asas}?`);
  if (!sah) return asas;
  // biome-ignore lint/suspicious/noControlCharactersInRegex: refusing control characters is the point
  if (/[\\\u0000-\u001f\u007f]/.test(laluan)) return asas;
  const nama = laluan.split("?")[0] ?? "";
  if (nama.split("/").includes("..")) return asas;
  return laluan;
}

/** Sign-in URL that returns to the page asked for (or the organisation home). `?ke=` is URL-encoded and read by `sasaranSelamat`. */
export function pautanMasuk(locale: string, slug: string, laluan?: string | null): string {
  return `/${locale}/masuk?ke=${encodeURIComponent(laluanKembali(locale, slug, laluan))}`;
}

export function keputusanLayout(
  konteks: KonteksOrg,
  locale: string,
  slug: string,
  laluan?: string | null,
): KeputusanLayout {
  switch (konteks.jenis) {
    case "belum-masuk":
      return { tindakan: "alih", ke: pautanMasuk(locale, slug, laluan) };
    case "tiada-org":
      return { tindakan: "tiada" };
    case "tiada-akses":
      return { tindakan: "tolak" };
    case "ok":
      return { tindakan: "tunjuk" };
  }
}

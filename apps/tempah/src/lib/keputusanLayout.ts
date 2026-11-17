// Pure: maps the organisation context of a request to what the layout under /[locale]/o/[slug] must do.
// No Next, no DB. The layout performs the action (redirect, notFound, refusal panel or shell).

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";

export type KeputusanLayout =
  | { tindakan: "alih"; ke: string }
  | { tindakan: "tiada" }
  | { tindakan: "tolak" }
  | { tindakan: "tunjuk" };

/** Sign-in URL that returns to the organisation home afterwards. `?ke=` is URL-encoded and read by `sasaranSelamat`. */
export function pautanMasuk(locale: string, slug: string): string {
  return `/${locale}/masuk?ke=${encodeURIComponent(`/${locale}/o/${slug}`)}`;
}

export function keputusanLayout(konteks: KonteksOrg, locale: string, slug: string): KeputusanLayout {
  switch (konteks.jenis) {
    case "belum-masuk":
      return { tindakan: "alih", ke: pautanMasuk(locale, slug) };
    case "tiada-org":
      return { tindakan: "tiada" };
    case "tiada-akses":
      return { tindakan: "tolak" };
    case "ok":
      return { tindakan: "tunjuk" };
  }
}

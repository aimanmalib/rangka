// Tempah-specific view helpers of the report page (R13). The period helpers are shared: see `@rangka/teras`.

import type { JenisTempoh } from "@rangka/teras";

/** Path of the CSV download for the period. A plain link, so the locale prefix is written here (no router link). */
export function pautanCsv(locale: string, slug: string, jenis: JenisTempoh, tarikh: string): string {
  const q = new URLSearchParams({ tempoh: jenis, tarikh });
  return `/${encodeURIComponent(locale)}/o/${encodeURIComponent(slug)}/laporan/csv?${q.toString()}`;
}

/** Minutes as hours with one decimal in the user's locale, e.g. "1.5". */
export function formatJam(locale: string, minit: number): string {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(minit / 60);
}

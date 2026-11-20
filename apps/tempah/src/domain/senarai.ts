// View model of the list screens: "my tempahan" and approvals (R9, R10). Pure: no DB, no React, no clock reads.
// Dates and times are formatted by the helpers of `paparan.ts` and `packages/teras/src/waktu/zon.ts`; this file only composes them.

import { bacaanTempatan } from "@rangka/teras";
import type { StatusTempahan } from "../db/skema";
import { formatMinit, tarikhPanjang } from "./paparan";

/** Path of an organisation page. The locale prefix is added by the router link. `bahagian` is `saya` or `kelulusan`. */
export function pautanOrg(slug: string, bahagian?: "saya" | "kelulusan" | "tetapan"): string {
  const asas = `/o/${encodeURIComponent(slug)}`;
  return bahagian === undefined ? asas : `${asas}/${bahagian}`;
}

export interface RentangTempatan {
  /** Long local date of the start, in the user's locale. */
  tarikh: string;
  /** "HH:MM" local start and end in the organisation's zone. */
  masaMula: string;
  masaTamat: string;
}

/** A tempahan as the user reads it: the date and the time range in the organisation's zone, not the device's. */
export function rentangTempatan(locale: string, zon: string, mula: number, tamat: number): RentangTempatan {
  const dari = bacaanTempatan(zon, mula);
  const hingga = bacaanTempatan(zon, tamat);
  return {
    tarikh: tarikhPanjang(locale, dari.tarikh),
    masaMula: formatMinit(dari.minitHari),
    masaTamat: formatMinit(hingga.minitHari),
  };
}

/** Rows split by whether they have started. The start decides, like the not-started rule of `ubahStatus`. */
export function kumpulMasa<T extends { mula: number; id: string }>(
  baris: readonly T[],
  sekarang: Date,
): { akanDatang: T[]; lepas: T[] } {
  const now = sekarang.getTime();
  const tertib = (a: T, b: T) => a.mula - b.mula || a.id.localeCompare(b.id);
  const akanDatang = baris.filter((b) => b.mula > now).sort(tertib);
  // Past rows: latest first, the reverse of the upcoming order.
  const lepas = baris.filter((b) => b.mula <= now).sort((a, b) => tertib(b, a));
  return { akanDatang, lepas };
}

/** Show a cancel control? Only for a tempahan that can still be cancelled and has not started, for a role that may. */
export function bolehBatalBaris(
  baris: { status: StatusTempahan; mula: number },
  sekarang: Date,
  bolehBatal: boolean,
): boolean {
  return (
    bolehBatal && (baris.status === "menunggu" || baris.status === "diluluskan") && baris.mula > sekarang.getTime()
  );
}

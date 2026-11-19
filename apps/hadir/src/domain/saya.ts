// Shaping "my attendance" (R10): a service row as a row ready to show. Pure: no DB, no React, no clock (time is a
// parameter, zone from the organisation, never the device). A row has no marker and no other person, so nothing here can
// show a name; the flag of a manual mark is text only.

import type { StatusBaris } from "./kehadiran";
import { formatMula, type JenisSesiLabel, labelJenis } from "./senarai";

/** The fields of a service row (`BarisSaya`) that the shaping needs. */
export interface InputSaya {
  sesiId: string;
  tajuk: string;
  jenis: string;
  mula: number;
  status: StatusBaris;
  pada: number | null;
  manual: boolean;
}

export interface BarisSayaPaparan {
  id: string;
  tajuk: string;
  /** Label of the sesi type in the locale. */
  jenis: string;
  /** Local date and start time of the sesi. */
  mula: string;
  status: StatusBaris;
  /** Local date and time of the check-in; null for `tidakHadir`. */
  masa: string | null;
  /** The same instant as ISO 8601 (UTC), for the `<time>` element. */
  masaIso: string | null;
  manual: boolean;
  /** Where the title links (the attendance page of the sesi), or null: a role that may not open it gets plain text. */
  pautan: string | null;
}

export interface PilihanSaya {
  locale: string;
  zonMasa: string;
  jenisSesi: readonly JenisSesiLabel[];
  /** The organisation slug when the viewer may open the attendance page of a sesi (`lihatSenarai`), else null. */
  slugPautan: string | null;
}

export function bentukSaya(r: InputSaya, p: PilihanSaya): BarisSayaPaparan {
  const dasar = p.slugPautan === null ? null : `/o/${encodeURIComponent(p.slugPautan)}/sesi`;
  return {
    id: r.sesiId,
    tajuk: r.tajuk,
    jenis: labelJenis(p.jenisSesi, r.jenis, p.locale),
    mula: formatMula(r.mula, p.locale, p.zonMasa),
    status: r.status,
    masa: r.pada === null ? null : formatMula(r.pada, p.locale, p.zonMasa),
    masaIso: r.pada === null ? null : new Date(r.pada).toISOString(),
    manual: r.status !== "tidakHadir" && r.manual,
    pautan: dasar === null ? null : `${dasar}/${encodeURIComponent(r.sesiId)}`,
  };
}

export interface JumlahInput {
  hadir: number;
  lewat: number;
  tidakHadir: number;
}

/** The person's total number of rows when the list shows fewer of them (the cap applied), else null. */
export function jumlahJikaDipotong(bilBaris: number, jumlah: JumlahInput): number | null {
  const semua = jumlah.hadir + jumlah.lewat + jumlah.tidakHadir;
  return semua > bilBaris ? semua : null;
}

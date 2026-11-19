// Rows of the sesi list (R2, R5, R10, R14): what each role sees. Pure: no DB, no React, no clock (time is a parameter).
// The service hands a pengguna only open sesi that have started; here a role without `lihatSenarai` gets no counts. Staf
// and pentadbir see the attended count "x of y" (extras apart, never added to y).

import type { Peranan } from "@rangka/teras";
import { kebenaran } from "./izin";
import type { Keadaan } from "./keadaan";

export interface JenisSesiLabel {
  kunci: string;
  label: { ms: string; en: string };
}

/** The label of a sesi type in the locale; a key no longer in the settings shows the key itself. */
export function labelJenis(jenisSesi: readonly JenisSesiLabel[], kunci: string, locale: string): string {
  const j = jenisSesi.find((x) => x.kunci === kunci);
  if (j === undefined) return kunci;
  const label = locale === "en" ? j.label.en : j.label.ms;
  return label.trim() === "" ? kunci : label;
}

export type KunciKeadaan = "dibuka" | "belumMula" | "ditutup";

/** Open, not started yet (a clock set back), or closed. */
export function kunciKeadaan(k: Keadaan): KunciKeadaan {
  if (k.jenis === "dibuka") return "dibuka";
  return k.sebab === "belumMula" ? "belumMula" : "ditutup";
}

/** The message key of each state text. */
export const kunciTeksKeadaan: Readonly<Record<KunciKeadaan, string>> = {
  dibuka: "status.hadir.dibuka",
  belumMula: "status.hadir.belumMula",
  ditutup: "status.hadir.ditutup",
};

/** Local date and time of an instant in the organisation's zone (never the device zone). */
export function formatMula(ms: number, locale: string, zonMasa: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: zonMasa }).format(ms);
}

/** The fields of a list row that the shaping needs (a `BarisSenarai` fits). */
export interface InputBaris {
  id: string;
  tajuk: string;
  jenis: string;
  mula: number;
  /** Who opened the sesi: "own" rights (projector page) depend on it. */
  pembuka_id: string;
  keadaan: Keadaan;
  /** Size of the expected list. */
  bilJangkaan: number;
}

export interface KiraanPaparan {
  /** Expected people marked present. */
  x: number;
  /** Size of the expected list. */
  y: number;
  /** Marked people not on the list. */
  tambahan: number;
}

/** A row ready to render. A row without the right to see counts has no `kiraan` key at all. */
export interface BarisPaparan {
  id: string;
  tajuk: string;
  jenis: string;
  mula: string;
  keadaan: KunciKeadaan;
  /** Where the title links: the attendance page for a role that may see the list, else the check-in page. */
  pautan: JenisPautan;
  kiraan?: KiraanPaparan;
}

export interface PilihanBaris {
  peranan: Peranan;
  /** The signed-in user, to tell a sesi they opened from another one. */
  penggunaId: string;
  jenisSesi: readonly JenisSesiLabel[];
  locale: string;
  zonMasa: string;
  /** Attended counts by sesi id; a sesi missing from it has nobody marked. */
  kiraan: ReadonlyMap<string, { x: number; tambahan: number }>;
}

export type JenisPautan = "kehadiran" | "paparan" | "daftar";

/**
 * The page the title of a row links to, or null when it has no link. "kehadiran": the attendance page of the sesi, in every
 * state (a closed sesi too). "paparan": the projector page of a sesi that is open or not yet started. "daftar": the
 * check-in page, only of a sesi that is open and has started.
 */
export function laluanBaris(b: Pick<BarisPaparan, "id" | "keadaan">, slug: string, pautan: JenisPautan): string | null {
  const dasar = `/o/${encodeURIComponent(slug)}`;
  const id = encodeURIComponent(b.id);
  if (pautan === "kehadiran") return `${dasar}/sesi/${id}`;
  if (pautan === "paparan") return b.keadaan === "ditutup" ? null : `${dasar}/sesi/${id}/paparan`;
  return b.keadaan === "dibuka" ? `${dasar}/hadir/${id}` : null;
}

/**
 * Shape the rows for one role, in the order given (newest first). Which sesi a role may see is decided by the service
 * (`senaraiSesi`), not here; this only hides the counts from a role without `lihatSenarai` and picks the link per row.
 */
export function bentukBaris(baris: readonly InputBaris[], p: PilihanBaris): BarisPaparan[] {
  const semua = kebenaran(p.peranan).lihatSenarai;
  return baris.map((b) => {
    const asas: BarisPaparan = {
      id: b.id,
      tajuk: b.tajuk,
      jenis: labelJenis(p.jenisSesi, b.jenis, p.locale),
      mula: formatMula(b.mula, p.locale, p.zonMasa),
      keadaan: kunciKeadaan(b.keadaan),
      pautan: semua ? "kehadiran" : "daftar",
    };
    if (!semua) return asas;
    const k = p.kiraan.get(b.id);
    return { ...asas, kiraan: { x: k?.x ?? 0, y: b.bilJangkaan, tambahan: k?.tambahan ?? 0 } };
  });
}

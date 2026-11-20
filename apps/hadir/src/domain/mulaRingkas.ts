// Compact local start of a sesi for the report (R4, R13): day, short month and time, in the organisation's zone and the
// user's locale. The year is left out when it is the year of the period. Pure: no clock, no DB.

export interface MulaRingkas {
  /** Text to show, for example "16 Nov, 11:58 PG". */
  teks: string;
  /** The instant as an ISO string for `<time dateTime>`. */
  iso: string;
}

function tahunDiZon(ms: number, zonMasa: string): number {
  return Number(new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: zonMasa }).format(ms));
}

/** `tahunTempoh` is the year of the period the report shows; another year is written out. */
export function formatMulaRingkas(ms: number, locale: string, zonMasa: string, tahunTempoh: number): MulaRingkas {
  const denganTahun = tahunDiZon(ms, zonMasa) !== tahunTempoh;
  const teks = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    ...(denganTahun ? { year: "numeric" } : {}),
    hour: "numeric",
    minute: "2-digit",
    timeZone: zonMasa,
  }).format(ms);
  return { teks, iso: new Date(ms).toISOString() };
}

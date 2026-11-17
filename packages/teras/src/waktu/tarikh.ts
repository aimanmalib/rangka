// tarikh.ts — pure date helpers on YYYY-MM-DD strings. Arithmetic runs in UTC so the server's
// local time zone never shifts a day. Browser-safe: Intl only, no DB.

const BENTUK_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_SEHARI = 24 * 60 * 60 * 1000;

function ms(iso: string): number {
  const padan = BENTUK_ISO.exec(iso);
  if (padan === null) throw new RangeError(`Invalid date "${iso}", expected YYYY-MM-DD`);
  return Date.UTC(Number(padan[1]), Number(padan[2]) - 1, Number(padan[3]));
}

/** The calendar date of `masa` as seen in the time zone `zonMasa`, as YYYY-MM-DD. */
export function tarikhDiZon(masa: Date, zonMasa: string): string {
  const bahagian = new Intl.DateTimeFormat("en-US", {
    timeZone: zonMasa,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(masa);
  const ambil = (jenis: Intl.DateTimeFormatPartTypes): string => bahagian.find((b) => b.type === jenis)?.value ?? "";
  return `${ambil("year")}-${ambil("month")}-${ambil("day")}`;
}

/** `iso` moved by `hari` days (negative = earlier). */
export function tambahHari(iso: string, hari: number): string {
  return new Date(ms(iso) + hari * MS_SEHARI).toISOString().slice(0, 10);
}

/** Year and month (1–12) of `iso`. */
export function tahunBulan(iso: string): { tahun: number; bulan: number } {
  const d = new Date(ms(iso));
  return { tahun: d.getUTCFullYear(), bulan: d.getUTCMonth() + 1 };
}

/** Short day and month in `locale`, e.g. for a table cell. */
export function tarikhPendek(locale: string, iso: string): string {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(ms(iso));
}

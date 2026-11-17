// kalendar.ts — pure calendar helpers. Date arithmetic runs in UTC so the local time zone can never shift a day.

export type HariMula = 0 | 1;

export interface HariKalendar {
  /** YYYY-MM-DD */
  tarikh: string;
  dalamBulan: boolean;
}

const MS_SEHARI = 24 * 60 * 60 * 1000;

function semakBulan(tahun: number, bulan: number): void {
  if (!Number.isInteger(tahun) || !Number.isInteger(bulan) || bulan < 1 || bulan > 12) {
    throw new RangeError(`gridBulan: invalid year/month ${tahun}/${bulan}`);
  }
}

// Date.UTC maps years 0–99 to 1900–1999; setUTCFullYear does not.
function utc(tahun: number, bulan0: number, hari: number): number {
  const d = new Date(0);
  d.setUTCFullYear(tahun, bulan0, hari);
  return d.getTime();
}

function format(ms: number): string {
  const d = new Date(ms);
  const dua = (n: number) => String(n).padStart(2, "0");
  return `${String(d.getUTCFullYear()).padStart(4, "0")}-${dua(d.getUTCMonth() + 1)}-${dua(d.getUTCDate())}`;
}

/** Whole weeks (rows of 7) covering the month; neighbour-month days fill the first and last row. */
export function gridBulan(tahun: number, bulan: number, hariMula: HariMula): HariKalendar[][] {
  semakBulan(tahun, bulan);
  const pertama = utc(tahun, bulan - 1, 1);
  const bilHari = new Date(utc(tahun, bulan, 0)).getUTCDate();
  const depan = (new Date(pertama).getUTCDay() - hariMula + 7) % 7;
  const bilBaris = Math.ceil((depan + bilHari) / 7);
  const mula = pertama - depan * MS_SEHARI;

  return Array.from({ length: bilBaris }, (_, b) =>
    Array.from({ length: 7 }, (_, h) => {
      const ms = mula + (b * 7 + h) * MS_SEHARI;
      const d = new Date(ms);
      return { tarikh: format(ms), dalamBulan: d.getUTCFullYear() === tahun && d.getUTCMonth() === bulan - 1 };
    }),
  );
}

/** Seven weekday names, starting at `hariMula`, from Intl. */
export function namaHari(locale: string, hariMula: HariMula, gaya: "short" | "narrow"): string[] {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: gaya, timeZone: "UTC" });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => fmt.format(utc(2023, 0, 1 + hariMula + i)));
}

/** Month and year, e.g. for a caption, from Intl. */
export function tajukBulan(locale: string, tahun: number, bulan: number): string {
  semakBulan(tahun, bulan);
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    utc(tahun, bulan - 1, 1),
  );
}

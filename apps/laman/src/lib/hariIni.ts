import { type HariMinggu, hariMinggu, type Tetapan } from "@rangka/teras";

// Intl weekday "short" (en-US) dalam susunan hariMinggu (isn..aha).
// Intl short weekday names (en-US), aligned with hariMinggu (Mon..Sun).
const hariIntl = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Day key (isn..aha) of `masa` as seen in the time zone `zonMasa`. */
export function kunciHari(masa: Date, zonMasa: string): HariMinggu {
  const nama = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: zonMasa }).format(masa);
  const indeks = hariIntl.indexOf(nama as (typeof hariIntl)[number]);
  const kunci = hariMinggu[indeks];
  if (kunci === undefined) throw new Error(`Unexpected weekday "${nama}" for zone ${zonMasa}`);
  return kunci;
}

export interface WaktuHariIni {
  hari: HariMinggu;
  /** null = tutup hari ini / closed today */
  slot: { buka: string; tutup: string } | null;
}

/** Opening hours for the day that `masa` falls on in the organisation's time zone. */
export function waktuHariIni(
  waktuOperasi: Tetapan["waktuOperasi"],
  zonMasa: string,
  masa: Date = new Date(),
): WaktuHariIni {
  const hari = kunciHari(masa, zonMasa);
  return { hari, slot: waktuOperasi[hari] };
}

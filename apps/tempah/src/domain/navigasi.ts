// Navigation items of Tempah and which of them a role may see. Pure: no DB, no React, no clock.
// The list itself is read from konfig.json (`tetapan.navigasi`); the schema and the filter are shared (@rangka/aplikasi).

import { type ItemNavigasiKonfig, saringNavigasi } from "@rangka/aplikasi";
import type { Kebenaran } from "./izin";

/** The permissions an item may require: the boolean fields of `Kebenaran`. */
export const kunciPerlu = [
  "lihatNama",
  "buatTempahan",
  "batalSendiri",
  "urusSemua",
  "urusTetapan",
  "lihatLaporan",
] as const satisfies readonly (keyof Kebenaran)[];

export type KunciPerlu = (typeof kunciPerlu)[number];

export type ItemNavigasi = ItemNavigasiKonfig<KunciPerlu>;

/** The items a role may use, in the configured order. */
export function navigasiUntuk(item: readonly ItemNavigasi[], kebenaran: Pick<Kebenaran, KunciPerlu>): ItemNavigasi[] {
  return saringNavigasi(item, kebenaran);
}

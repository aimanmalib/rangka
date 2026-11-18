// Navigation items of Tempah and which of them a role may see. Pure: no DB, no React, no clock.
// The list itself is read from konfig.json (`tetapan.navigasi`); this file only filters it.

import type { NamaIkon } from "@rangka/ui";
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

export interface ItemNavigasi {
  /** Message key under `tempah.tab` and the identity of the item. */
  kunci: string;
  /** Path below `/o/<slug>`: "" is the organisation root. */
  laluan: string;
  ikon: NamaIkon;
  /** Shown only when this permission is true. Absent: shown to every member. */
  perlu?: KunciPerlu;
}

/** The items a role may use, in the configured order. */
export function navigasiUntuk(item: readonly ItemNavigasi[], kebenaran: Pick<Kebenaran, KunciPerlu>): ItemNavigasi[] {
  return item.filter((i) => i.perlu === undefined || kebenaran[i.perlu] === true);
}

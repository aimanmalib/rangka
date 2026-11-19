// Navigation items of Hadir and which of them a member may see. Pure: no DB, no React, no clock.
// The list itself is read from konfig.json (`tetapan.navigasi`); the schema and the filter are shared (@rangka/aplikasi).

import { type ItemNavigasiKonfig, saringNavigasi } from "@rangka/aplikasi";
import { type Kebenaran, kebenaran } from "./izin";

/** Permission names an item may require: exactly the keys of `Kebenaran` (read from `kebenaran`, so they cannot drift). */
export type KunciPerlu = keyof Kebenaran;

export const kunciPerlu: readonly KunciPerlu[] = Object.keys(kebenaran(undefined)) as KunciPerlu[];

export type ItemNavigasi = ItemNavigasiKonfig<KunciPerlu>;

/** The items a member may use, in the configured order. `kebenaran` maps a permission name to true or false. */
export function navigasiUntuk(
  item: readonly ItemNavigasi[],
  kebenaran: { readonly [kunci: string]: boolean },
): ItemNavigasi[] {
  return saringNavigasi(item, kebenaran);
}

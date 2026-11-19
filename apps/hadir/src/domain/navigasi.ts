// Navigation items of Hadir and which of them a member may see. Pure: no DB, no React, no clock.
// The list itself is read from konfig.json (`tetapan.navigasi`); the schema and the filter are shared (@rangka/aplikasi).

import { type ItemNavigasiKonfig, saringNavigasi } from "@rangka/aplikasi";

/**
 * Permission names an item may require. Empty until the permission table exists (task 24 writes `domain/izin.ts` and
 * lists its boolean keys here), so no configured item can name one yet.
 */
export const kunciPerlu: readonly string[] = [];

export type KunciPerlu = string;

export type ItemNavigasi = ItemNavigasiKonfig<KunciPerlu>;

/** The items a member may use, in the configured order. `kebenaran` maps a permission name to true or false. */
export function navigasiUntuk(
  item: readonly ItemNavigasi[],
  kebenaran: { readonly [kunci: string]: boolean },
): ItemNavigasi[] {
  return saringNavigasi(item, kebenaran);
}

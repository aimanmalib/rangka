// Generators for the property tests that run the REAL services. `bacaTetapanHadir` parses the stored settings against the
// bounds of `konfig.json` and falls back to the defaults when they fail, so generated settings must lie inside those
// bounds, or `bukaSesi` would copy defaults and the test would compare the wrong numbers. `ketatkanKeKonfig` clamps each
// generated number into the config bounds (the edges of the bounds stay frequent). No default value is read or asserted.

import fc from "fast-check";
import {
  type HadTetapanHadir,
  hadTetapanHadir,
  kunciAngkaHadir,
  skemaTetapanHadir,
  type TetapanHadir,
} from "../tetapan/skema";
import { arbSetelan } from "./penjana";

/** Every number of `s` moved into the config bounds. */
export function ketatkanKeKonfig(s: TetapanHadir, had: HadTetapanHadir = hadTetapanHadir): TetapanHadir {
  const hasil: Record<string, unknown> = { ...s };
  for (const n of kunciAngkaHadir) hasil[n] = Math.min(had[n].maks, Math.max(had[n].min, s[n]));
  return skemaTetapanHadir.parse(hasil);
}

/** Valid settings that the services will read back unchanged. */
export const arbSetelanDb: fc.Arbitrary<TetapanHadir> = arbSetelan.map((s) => ketatkanKeKonfig(s));

/** Settings with a code length of at least `minimum` digits (capped by the config maximum). */
export function arbSetelanKodPanjang(minimum: number): fc.Arbitrary<TetapanHadir> {
  const { min, maks } = hadTetapanHadir.panjangKod;
  return fc
    .tuple(arbSetelanDb, fc.integer({ min: Math.max(min, Math.min(minimum, maks)), max: maks }))
    .map(([s, panjangKod]) => ({ ...s, panjangKod }));
}

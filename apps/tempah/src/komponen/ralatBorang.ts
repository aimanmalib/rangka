// Small helpers of the settings forms: group field errors by field and turn their values into message parameters.
// Pure, so it is safe in client components and can be tested without React.

import type { NilaiRalat, RalatBorang } from "@/domain/borangTetapan";

/** Errors by field path (`panjangSlotMinit`, `jenisSumber.2.label.ms`, `nama`, `umum` …). */
export type PetaMedan = Readonly<Record<string, readonly RalatBorang[]>>;

export function petaRalat(ralat: readonly RalatBorang[]): PetaMedan {
  const peta: Record<string, RalatBorang[]> = {};
  for (const r of ralat) {
    const senarai = peta[r.medan] ?? [];
    senarai.push(r);
    peta[r.medan] = senarai;
  }
  return peta;
}

/** The errors of exactly this field path. */
export function ralatMedan(peta: PetaMedan, medan: string): readonly RalatBorang[] {
  return peta[medan] ?? [];
}

/**
 * Values for a message. The service gives both labels of a type that is still in use (`labelMs`, `labelEn`);
 * the message wants `{label}` in the language of the screen.
 */
export function paramRalat(locale: string, nilai?: NilaiRalat): Record<string, string | number> {
  const param: Record<string, string | number> = { ...nilai };
  const label = locale === "en" ? nilai?.labelEn : nilai?.labelMs;
  if (label !== undefined) param.label = label;
  return param;
}

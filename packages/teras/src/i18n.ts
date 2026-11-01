/** Senarai lokaliti yang disokong / Supported locales */
export const lokaliti = ["ms", "en"] as const;

/** Jenis lokaliti / Locale type */
export type Lokaliti = (typeof lokaliti)[number];

/** Lokaliti lalai / Default locale */
export const lokalitiLalai: Lokaliti = "ms";

/**
 * Semak sama ada nilai adalah lokaliti yang sah.
 * Check whether a value is a valid locale.
 */
export function isLokaliti(v: unknown): v is Lokaliti {
  return lokaliti.includes(v as Lokaliti);
}

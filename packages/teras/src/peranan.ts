// Peranan (roles) for Rangka.
// R3: slug must be lowercase a-z / 0-9 / '-', 3–40 chars, no leading/trailing '-'.

export const peranan = ["pentadbir", "staf", "pengguna"] as const;

export type Peranan = (typeof peranan)[number];

/**
 * Returns true if `x` is a valid Peranan value.
 */
export function isPeranan(x: unknown): x is Peranan {
  return peranan.includes(x as Peranan);
}

/**
 * Validates an organisation slug.
 *
 * Rules (R3):
 *   - Only lowercase ASCII letters (a-z), digits (0-9), and hyphens (-).
 *   - Length: 3–40 characters inclusive.
 *   - Must not start or end with a hyphen.
 */
export function slugSah(slug: string): boolean {
  if (slug.length < 3 || slug.length > 40) return false;
  if (slug.startsWith("-") || slug.endsWith("-")) return false;
  return /^[a-z0-9-]+$/.test(slug);
}

// Text helpers shared by the apps. Pure and browser-safe.

/** Number of characters as a person counts them (an emoji or accented letter is one), not UTF-16 units. */
export function panjangAksara(teks: string): number {
  return [...teks].length;
}

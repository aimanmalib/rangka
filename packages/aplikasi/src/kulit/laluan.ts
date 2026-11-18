// laluan.ts: pembantu tulen untuk laluan berawalan lokaliti. Tiada import next/*.
// Pure helpers for locale-prefixed paths. No next/* imports.

/**
 * Buang awalan lokaliti daripada laluan. Hanya segmen pertama yang SAMA dengan lokaliti dibuang,
 * jadi `/msx/a` kekal. Hasil sentiasa bermula dengan `/`.
 * Strip the locale prefix from a path. Only a first segment EQUAL to a locale is removed,
 * so `/msx/a` stays as it is. The result always starts with `/`.
 */
export function laluanTanpaLokaliti(laluan: string, locales: readonly string[]): string {
  const segmen = laluan.split("/");
  // "/ms/o/x" -> ["", "ms", "o", "x"]; the first segment sits at index 1.
  if (segmen[0] !== "" || !locales.includes(segmen[1] ?? "")) return laluan === "" ? "/" : laluan;
  const baki = segmen.slice(2).join("/");
  return `/${baki}`;
}

/** Senarai `generateStaticParams`: satu entri setiap lokaliti. / `generateStaticParams` list: one entry per locale. */
export function paramLokaliti(locales: readonly string[]): { locale: string }[] {
  return locales.map((locale) => ({ locale }));
}

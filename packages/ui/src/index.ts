/**
 * Senarai nama pemboleh ubah CSS token Rangka.
 * List of Rangka CSS token variable names.
 * Mestilah sepadan dengan tokens.css / Must match tokens.css.
 */
export const namaToken = [
  "--kapur",
  "--papan",
  "--dakwat",
  "--pensel",
  "--semak",
  "--garis",
  "--lembut",
  "--hijau-ok",
  "--kertas",
  "--kapur-2",
  "--hijau-ok-tint",
  "--pensel-tint",
  "--semak-tint",
  "--saiz-xs",
  "--saiz-sm",
  "--saiz-md",
  "--saiz-lg",
  "--saiz-xl",
  "--fon-tajuk",
  "--fon-badan",
  "--ruang-1",
  "--ruang-2",
  "--ruang-3",
  "--ruang-4",
  "--ruang-6",
  "--ruang-8",
  "--jejari-kecil",
  "--jejari-panel",
  "--jejari-bar",
  "--bayang-terapung",
] as const satisfies readonly string[];

export type NamaToken = (typeof namaToken)[number];

// Icon names and theme helpers only (no JSX/CSS), safe for config code such as next.config.ts.
// Components live in "@rangka/ui/kerangka" and "@rangka/ui/komponen".
export { type NamaIkon, namaIkon } from "./kerangka/namaIkon";
export { gayaTema, warnaSah } from "./kerangka/tema";

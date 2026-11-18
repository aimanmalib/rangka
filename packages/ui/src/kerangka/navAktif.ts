// navAktif.ts — which navigation item is current. Pure.
// Akar organisasi hanya aktif pada padanan tepat; lain-lain aktif untuk sub-laluan juga.
// The organisation root is active on an exact match only; other items also match sub-paths.
// `pathname` is without the locale prefix (next-intl usePathname).
export function navAktif(pathname: string, asas: string, laluan: string): boolean {
  const sasaran = `${asas}${laluan}`;
  if (laluan === "") return pathname === sasaran || pathname === `${sasaran}/`;
  return pathname === sasaran || pathname.startsWith(`${sasaran}/`);
}

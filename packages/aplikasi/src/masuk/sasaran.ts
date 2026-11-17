// packages/aplikasi/src/masuk/sasaran.ts
// Ke mana pengguna dihantar selepas log masuk. Hanya laluan dalam tapak yang dipatuhi:
// "//host" dan "/\host" ialah URL relatif protokol dalam pelayar (ubah hala terbuka), jadi jatuh ke laman utama lokaliti.
// Where to send the user after sign-in. Only same-site paths are honoured:
// "//host" and "/\host" are protocol-relative URLs in browsers (open redirect), so they fall back to the locale home.
export function sasaranSelamat(ke: string | null, locale: string): string {
  if (ke?.startsWith("/") && !ke.startsWith("//") && !ke.startsWith("/\\")) return ke;
  return `/${locale}`;
}

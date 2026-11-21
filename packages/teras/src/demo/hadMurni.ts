// Pure parts of the demo rate limit (demo R5). No DB, no clock read, no environment: the secret and the time are parameters.

import { createHmac } from "node:crypto";

const MS_MINIT = 60_000;
/** Hex characters kept from the HMAC. Enough to tell clients apart; short enough that a leaked table names no address. */
const panjangKunci = 16;

/**
 * The key of a client's counter: HMAC-SHA256(rahsia, `aplikasi` + "\n" + `ip`) in hex, the first 16 characters.
 * The app name is part of the input, so each app has its own budget for one address. The address itself is never stored.
 */
export function kunciHad(rahsia: string, aplikasi: string, ip: string): string {
  if (rahsia === "") throw new Error("demo rate limit: the secret must not be empty");
  return createHmac("sha256", rahsia).update(`${aplikasi}\n${ip}`).digest("hex").slice(0, panjangKunci);
}

/** Index of the window that holds `sekarangMs`: floor(now / (M x 60 000)). */
export function tetingkapHad(sekarangMs: number, tetingkapMinit: number): number {
  return Math.floor(sekarangMs / (tetingkapMinit * MS_MINIT));
}

/** Whole minutes left until the window of `sekarangMs` ends, rounded up, never below 1. */
export function minitTinggal(sekarangMs: number, tetingkapMinit: number): number {
  const akhir = (tetingkapHad(sekarangMs, tetingkapMinit) + 1) * tetingkapMinit * MS_MINIT;
  return Math.max(1, Math.ceil((akhir - sekarangMs) / MS_MINIT));
}

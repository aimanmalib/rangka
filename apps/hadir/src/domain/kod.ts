// The kod itself (R6, R7). No random source of its own: the caller injects `acak`.
// `timingSafeEqual` is a comparison, not a random source, so it is allowed here.

import { timingSafeEqual } from "node:crypto";

/** Source of randomness: an integer in `[0, maks)`. The service passes `node:crypto` `randomInt`; tests pass a seeded one. */
export type Acak = (maks: number) => number;

/**
 * Safety bound for the redraw loop. It only matters for a broken `acak` (one that keeps returning an excluded value),
 * since a sound source leaves this chance negligible unless `elak` covers nearly every value.
 */
const CUBAAN_MAKS = 10_000;

/** A kod as digits: zero-padded to `panjang`. Throws when the value is not an integer that fits. Serves R6. */
export function formatKod(nilai: number, panjang: number): string {
  if (!Number.isSafeInteger(panjang) || panjang < 1)
    throw new RangeError("formatKod: length must be a positive integer");
  if (!Number.isSafeInteger(nilai) || nilai < 0 || nilai >= 10 ** panjang) {
    throw new RangeError("formatKod: value does not fit the length");
  }
  return String(nilai).padStart(panjang, "0");
}

/**
 * True when `taip` is exactly `panjang` ASCII digits `0-9` and nothing else: no spaces, no sign, no full-width or other
 * Unicode digits. Serves R7 (shape check before the compare).
 */
export function bentukKodSah(taip: string, panjang: number): boolean {
  if (taip.length !== panjang) return false;
  for (let i = 0; i < taip.length; i++) {
    const c = taip.charCodeAt(i);
    if (c < 48 || c > 57) return false;
  }
  return true;
}

/**
 * Draws a kod of `panjang` digits: `formatKod(acak(10^panjang), panjang)`, redrawn while the result is in `elak`
 * (the stored codes of the neighbouring windows). Throws when `elak` covers every possible value, or when `acak` cannot
 * produce a value outside `elak` after a bounded number of draws. Serves R6.
 */
export function janaKod(panjang: number, acak: Acak, elak: Iterable<string> = []): string {
  const maks = 10 ** panjang;
  const dielak = new Set<string>();
  for (const e of elak) if (bentukKodSah(e, panjang)) dielak.add(e);
  if (dielak.size >= maks) throw new RangeError("janaKod: every value is excluded");
  for (let i = 0; i < CUBAAN_MAKS; i++) {
    const kod = formatKod(acak(maks), panjang);
    if (!dielak.has(kod)) return kod;
  }
  throw new RangeError("janaKod: no value outside the excluded set was drawn");
}

/**
 * The stored codes of the windows next to `n` (`n - 1` and `n + 1`) that exist in `peta` (window index to kod).
 * The draw for window `n` excludes them, so adjacent windows never share a kod. Serves R6.
 */
export function kodJiran(peta: ReadonlyMap<number, string>, n: number): string[] {
  const hasil: string[] = [];
  for (const j of [n - 1, n + 1]) {
    const kod = peta.get(j);
    if (kod !== undefined) hasil.push(kod);
  }
  return hasil;
}

/**
 * Constant-time comparison of the typed value with a stored kod. Different lengths give `false` without throwing
 * (the length is not secret: it is the sesi's code length). Serves R7.
 */
export function padanKod(taip: string, simpan: string): boolean {
  const a = Buffer.from(taip, "utf8");
  const b = Buffer.from(simpan, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

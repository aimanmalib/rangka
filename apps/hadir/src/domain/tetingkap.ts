// Code windows (R4, R6). Integer epoch-ms arithmetic only: no zone, no local `Date` methods, so a daylight-saving change
// cannot move a window. The clock is a parameter.

const MS_SESAAT = 1000;

/**
 * Index of the code window at `sekarang`: `floor((sekarang - mula) / (saatPutaran × 1000))`, or `null` before `mula`
 * (the sesi has not started, for example after a clock was set back). Serves R4 and R6.
 */
export function indeksTetingkap(mula: number, saatPutaran: number, sekarang: number): number | null {
  if (sekarang < mula) return null;
  return Math.floor((sekarang - mula) / (saatPutaran * MS_SESAAT));
}

/** UTC start of window `n`: `mula + n × saatPutaran × 1000`. Serves R4 (code window start is stored as an instant). */
export function mulaTetingkap(mula: number, saatPutaran: number, n: number): number {
  return mula + n * saatPutaran * MS_SESAAT;
}

/**
 * Milliseconds until the current window ends, in `(0, saatPutaran × 1000]`: exactly on a window edge a full window is
 * left, because the new window has just started. `null` before `mula`. Serves R9 (countdown from the server).
 */
export function bakiMs(mula: number, saatPutaran: number, sekarang: number): number | null {
  if (sekarang < mula) return null;
  const panjang = saatPutaran * MS_SESAAT;
  return panjang - ((sekarang - mula) % panjang);
}

/**
 * The windows whose kod is accepted when the current window is `n`: `[n]`, plus `n - 1` only when `grace` is 1 and
 * `n ≥ 1`. Never more than one earlier window, never a later one. Serves R6.
 */
export function tetingkapDiterima(n: number, grace: 0 | 1): number[] {
  return grace === 1 && n >= 1 ? [n, n - 1] : [n];
}

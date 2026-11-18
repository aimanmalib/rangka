// Status of a check-in (R7).

const MS_SEMINIT = 60_000;

export type StatusKehadiran = "hadir" | "lewat";

/**
 * `lewat` only when the check-in is strictly later than `lewatMinit` minutes after `mula`; at the threshold to the
 * millisecond it is still `hadir`. Serves R3, R7.
 */
export function statusKehadiran(mula: number, pada: number, lewatMinit: number): StatusKehadiran {
  return pada > mula + lewatMinit * MS_SEMINIT ? "lewat" : "hadir";
}

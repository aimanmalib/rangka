// SERVER-ONLY (imports `RalatAkses`). The "run this save, refuse a role without permission" wrapper that the settings
// form services of Tempah and Hadir share. The wrapper changes nothing else: other errors are thrown on.

import { RalatAkses } from "./akses";
import { type RalatBorang, ralatTiadaAkses } from "./borang";

/**
 * Runs `kerja`. A `RalatAkses` thrown inside it becomes the whole-form "no access" result; any other error is thrown on.
 * The caller dedupes the service's errors with `ralatUnik` inside `kerja`.
 */
export async function jagaAkses<T>(kerja: () => Promise<T>): Promise<T | { ok: false; ralat: RalatBorang[] }> {
  try {
    return await kerja();
  } catch (e) {
    if (e instanceof RalatAkses) return ralatTiadaAkses();
    throw e;
  }
}

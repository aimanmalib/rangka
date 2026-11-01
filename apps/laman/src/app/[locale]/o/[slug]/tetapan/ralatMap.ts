/**
 * ralatMap.ts — Field error mapping for settings form validation.
 *
 * Converts server error arrays (with zod-style paths like "waktuOperasi.isn.tutup")
 * into a map keyed by field identifier. Paths starting with "waktuOperasi." are
 * shortened to their first two segments (e.g. "waktuOperasi.isn.tutup" → "waktuOperasi.isn").
 * First error wins per field (no overwrites).
 */

export type RalatMap = Record<string, string>;

export function buatRalatMap(ralat: Array<{ medan: string; kunci: string }>): RalatMap {
  const peta: RalatMap = {};

  for (const { medan, kunci } of ralat) {
    // Shorten medan if it starts with "waktuOperasi."
    let kunciMedan = medan;
    if (medan.startsWith("waktuOperasi.")) {
      const bahagian = medan.split(".");
      kunciMedan = `${bahagian[0]}.${bahagian[1]}`;
    }

    // First error wins — do not overwrite
    if (!(kunciMedan in peta)) {
      peta[kunciMedan] = kunci;
    }
  }

  return peta;
}

// Helpers shared by the service property tests (tasks 16): a fresh database per run, members created on demand, codes
// written straight into `kod_tetingkap` with a known value, and random sources that are scripted or forbidden.
// Tests only. Invented data only.

import type { Peranan } from "@rangka/teras";
import type { Db } from "@rangka/teras/pelayan";
import { buatPenggunaDanAhli } from "@rangka/teras/ujian";
import { dbUjianHadir } from "../db/ujian";
import { type Acak, formatKod } from "../domain/kod";
import { bacaKod } from "../servis/kod";
import type { RekodSesi } from "../servis/sesiTutup";
import { taruhKod } from "./bantuDaftar";

/** Run `kerja` on a fresh database and close it afterwards, whatever happens. */
export async function denganDb<T>(kerja: (db: Db) => Promise<T>): Promise<T> {
  const db = await dbUjianHadir();
  try {
    return await kerja(db);
  } finally {
    db.$client.close();
  }
}

/** Add a member (and the user row) to an organisation. */
export async function orangBaru(
  db: Db,
  organisasiId: string,
  id: string,
  peranan: Peranan = "pengguna",
): Promise<string> {
  await buatPenggunaDanAhli(db, organisasiId, id, peranan);
  return id;
}

/**
 * A kod of the sesi's length that is a pure function of the window and a seed. Different windows give different codes
 * (the step 9973 is coprime to 10, so two windows less than 10^4 apart never collide), whatever the length (4 or more).
 */
export function kodUjian(panjangKod: number, n: number, benih = 0): string {
  return formatKod(((n + 1) * 9973 + benih * 7919) % 10 ** panjangKod, panjangKod);
}

/** Store `kodUjian` for window `n` when the window has no code yet, and return the stored one. */
export async function simpanKodUjian(db: Db, sesi: RekodSesi, n: number, benih = 0): Promise<string> {
  const ada = await bacaKod(db, sesi, n);
  if (ada !== null) return ada;
  const kod = kodUjian(sesi.panjang_kod, n, benih);
  await taruhKod(db, sesi, n, kod);
  return kod;
}

/** A random source that returns the given values in order, then repeats the last one. */
export function acakUrutan(nilai: readonly number[]): Acak {
  let i = 0;
  return () => {
    const v = nilai[Math.min(i, nilai.length - 1)];
    i += 1;
    if (v === undefined) throw new Error("acakUrutan: no values");
    return v;
  };
}

/** A random source that counts its reads, to prove "the code source was never read". */
export function acakPengira(asal: Acak): { acak: Acak; bacaan: () => number } {
  let bil = 0;
  return {
    acak: (maks) => {
      bil += 1;
      return asal(maks);
    },
    bacaan: () => bil,
  };
}

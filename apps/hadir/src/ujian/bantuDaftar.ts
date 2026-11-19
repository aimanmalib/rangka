// Helpers shared by the check-in tests (`daftarMasuk*.test.ts`). Tests only. Invented data only.
// The limits below are chosen here and copied onto the sesi row; no test asserts a default of `konfig.json`.
// The codes are 8 digits, so a leak into an audit row can be searched as a substring.

import type { Db } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { cubaanKod, kehadiran, kodTetingkap } from "../db/skema";
import type { Acak } from "../domain/kod";
import { daftarMasuk, type HasilDaftarMasuk } from "../servis/daftarMasuk";
import type { RekodSesi } from "../servis/sesiTutup";
import type { TetapanHadir } from "../tetapan/skema";
import { T } from "./bantuSesi";
import { masukkanSesi, type OrganisasiContoh, tetapanHadirContoh } from "./fixture";

export const PANJANG_KOD = 8;
export const SAAT_PUTARAN = 30;
export const TETINGKAP_MS = SAAT_PUTARAN * 1000;
export const LEWAT_MINIT = 5;
export const SAAT_KUNCI = 60;
export const HAD_SALAH = 3;
export const PANJANG_SESI = 60;

/** What `acak` returns, so the code a first call creates is known. */
export const NILAI_ACAK = 12_345_678;
export const KOD_ACAK = "12345678";
export const KOD_LAIN = "87654321";
export const KOD_SALAH = "99999999";

export const setelanDaftar = (ganti: Partial<TetapanHadir> = {}): TetapanHadir =>
  tetapanHadirContoh({
    panjangKod: PANJANG_KOD,
    saatPutaran: SAAT_PUTARAN,
    grace: 1,
    hadSalah: HAD_SALAH,
    saatKunci: SAAT_KUNCI,
    lewatMinit: LEWAT_MINIT,
    panjangSesiMinit: PANJANG_SESI,
    ...ganti,
  });

/** Always the same value: the code of any window it creates is `KOD_ACAK`. */
export const acakTetap: Acak = () => NILAI_ACAK;

/** A random source that must never be read. */
export const acakTerlarang: Acak = () => {
  throw new Error("the code source was read");
};

export const sesiDaftar = (
  db: Db,
  o: OrganisasiContoh,
  p: { id?: string; setelan?: TetapanHadir; jangkaan?: string[]; tamat?: number; mula?: number } = {},
): Promise<RekodSesi> =>
  masukkanSesi(db, {
    id: p.id ?? "s1",
    organisasiId: o.id,
    pembukaId: o.staf,
    mula: p.mula ?? T,
    setelan: p.setelan ?? setelanDaftar(),
    jangkaan: p.jangkaan ?? [o.pengguna[0]],
    ...(p.tamat === undefined ? {} : { tamat: p.tamat }),
  });

/** Write a code of window `n` straight into the table (as a test of "what is stored", not through the service). */
export async function taruhKod(db: Db, sesi: RekodSesi, n: number, kod: string): Promise<void> {
  await db.insert(kodTetingkap).values({
    sesi_id: sesi.id,
    tetingkap: n,
    organisasi_id: sesi.organisasi_id,
    bermula_pada: sesi.mula + n * sesi.saat_putaran * 1000,
    kod,
    dicipta_pada: sesi.mula,
  });
}

export const tetingkapPada = (sesi: RekodSesi, sekarang: number): number =>
  Math.floor((sekarang - sesi.mula) / (sesi.saat_putaran * 1000));

export function daftar(
  db: Db,
  o: OrganisasiContoh,
  p: { sesiId?: string; aktorId: string; kod: string; sekarang: number; acak?: Acak },
): Promise<HasilDaftarMasuk> {
  return daftarMasuk(db, {
    organisasiId: o.id,
    aktorId: p.aktorId,
    sesiId: p.sesiId ?? "s1",
    kod: p.kod,
    sekarang: p.sekarang,
    acak: p.acak ?? acakTetap,
  });
}

export const kodTersimpan = async (db: Db, sesiId: string) =>
  (await db.select().from(kodTetingkap).where(eq(kodTetingkap.sesi_id, sesiId))).map((k) => k.kod);

export async function bacaCubaan(db: Db, sesiId: string, penggunaId: string) {
  const [b] = await db
    .select()
    .from(cubaanKod)
    .where(and(eq(cubaanKod.sesi_id, sesiId), eq(cubaanKod.pengguna_id, penggunaId)));
  return b;
}

export const barisKehadiran = (db: Db, sesiId: string) =>
  db.select().from(kehadiran).where(eq(kehadiran.sesi_id, sesiId));

export const bilCubaan = async (db: Db, sesiId: string) =>
  (await db.select().from(cubaanKod).where(eq(cubaanKod.sesi_id, sesiId))).length;

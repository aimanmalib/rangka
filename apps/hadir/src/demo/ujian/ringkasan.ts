// Helpers of the Hadir clone tests: snapshots and id-free projections of the Hadir rows of one organisation. Tests only.
// A projection replaces ids by names and titles, so a copy can be compared with its template after the id map.
// Projections are sorted by keys that do not hold an instant, so a time shift cannot change the order.

import { type Db, skema } from "@rangka/teras/pelayan";
import { asc, eq } from "drizzle-orm";
import { cubaanKod, jangkaan, kehadiran, kodTetingkap, sesiHadir, tetapanHadir } from "../../db/skema";

export interface ProyeksiSesi {
  tajuk: string;
  jenis: string;
  pembuka: string;
  mula: number;
  panjangMinit: number;
  status: string;
  tamat: number | null;
  /** The six copied settings as one string. */
  salinanTetapan: string;
}

export interface ProyeksiKehadiran {
  sesi: string;
  pengguna: string;
  status: string;
  pada: number;
  dijangka: boolean;
  manual: boolean;
  penanda: string | null;
}

export interface ProyeksiJangkaan {
  sesi: string;
  pengguna: string;
}

const banding = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

async function namaPengguna(db: Db): Promise<Map<string, string>> {
  const baris = await db.select({ id: skema.pengguna.id, name: skema.pengguna.name }).from(skema.pengguna);
  return new Map(baris.map((p) => [p.id, p.name]));
}

export async function proyeksiSesi(db: Db, organisasiId: string): Promise<ProyeksiSesi[]> {
  const nama = await namaPengguna(db);
  const baris = await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, organisasiId));
  return baris
    .map((s) => ({
      tajuk: s.tajuk,
      jenis: s.jenis,
      pembuka: nama.get(s.pembuka_id) ?? `(unknown: ${s.pembuka_id})`,
      mula: s.mula,
      panjangMinit: s.panjang_minit,
      status: s.status,
      tamat: s.tamat,
      salinanTetapan: JSON.stringify([
        s.panjang_kod,
        s.saat_putaran,
        s.grace,
        s.had_salah,
        s.saat_kunci,
        s.lewat_minit,
      ]),
    }))
    .sort((a, b) => banding(a.tajuk, b.tajuk));
}

export async function proyeksiKehadiran(db: Db, organisasiId: string): Promise<ProyeksiKehadiran[]> {
  const nama = await namaPengguna(db);
  const judul = new Map(
    (await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, organisasiId))).map((s) => [s.id, s.tajuk]),
  );
  const baris = await db.select().from(kehadiran).where(eq(kehadiran.organisasi_id, organisasiId));
  return baris
    .map((k) => ({
      sesi: judul.get(k.sesi_id) ?? `(sesi of another organisation: ${k.sesi_id})`,
      pengguna: nama.get(k.pengguna_id) ?? `(unknown: ${k.pengguna_id})`,
      status: k.status,
      pada: k.pada,
      dijangka: k.dijangka,
      manual: k.manual,
      penanda: k.ditanda_oleh === null ? null : (nama.get(k.ditanda_oleh) ?? `(unknown: ${k.ditanda_oleh})`),
    }))
    .sort((a, b) => banding(`${a.sesi}|${a.pengguna}`, `${b.sesi}|${b.pengguna}`));
}

export async function proyeksiJangkaan(db: Db, organisasiId: string): Promise<ProyeksiJangkaan[]> {
  const nama = await namaPengguna(db);
  const judul = new Map(
    (await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, organisasiId))).map((s) => [s.id, s.tajuk]),
  );
  const baris = await db.select().from(jangkaan).where(eq(jangkaan.organisasi_id, organisasiId));
  return baris
    .map((j) => ({
      sesi: judul.get(j.sesi_id) ?? `(sesi of another organisation: ${j.sesi_id})`,
      pengguna: nama.get(j.pengguna_id) ?? `(unknown: ${j.pengguna_id})`,
    }))
    .sort((a, b) => banding(`${a.sesi}|${a.pengguna}`, `${b.sesi}|${b.pengguna}`));
}

/** Every Hadir row of one organisation as one string, for a byte-for-byte comparison before and after. */
export async function ringkasanHadir(db: Db, organisasiId: string): Promise<string> {
  const o = organisasiId;
  return JSON.stringify({
    sesi: await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, o)).orderBy(asc(sesiHadir.id)),
    jangkaan: await db
      .select()
      .from(jangkaan)
      .where(eq(jangkaan.organisasi_id, o))
      .orderBy(asc(jangkaan.sesi_id), asc(jangkaan.pengguna_id)),
    kehadiran: await db.select().from(kehadiran).where(eq(kehadiran.organisasi_id, o)).orderBy(asc(kehadiran.id)),
    kod: await db
      .select()
      .from(kodTetingkap)
      .where(eq(kodTetingkap.organisasi_id, o))
      .orderBy(asc(kodTetingkap.sesi_id), asc(kodTetingkap.tetingkap)),
    cubaan: await db
      .select()
      .from(cubaanKod)
      .where(eq(cubaanKod.organisasi_id, o))
      .orderBy(asc(cubaanKod.sesi_id), asc(cubaanKod.pengguna_id)),
    tetapan: await db.select().from(tetapanHadir).where(eq(tetapanHadir.organisasi_id, o)),
  });
}

export interface KiraanHadir {
  sesi: number;
  jangkaan: number;
  kehadiran: number;
  kod: number;
  cubaan: number;
  tetapan: number;
}

/** Number of Hadir rows of one organisation, per table. */
export async function kiraanHadir(db: Db, organisasiId: string): Promise<KiraanHadir> {
  const o = organisasiId;
  return {
    sesi: (await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, o))).length,
    jangkaan: (await db.select().from(jangkaan).where(eq(jangkaan.organisasi_id, o))).length,
    kehadiran: (await db.select().from(kehadiran).where(eq(kehadiran.organisasi_id, o))).length,
    kod: (await db.select().from(kodTetingkap).where(eq(kodTetingkap.organisasi_id, o))).length,
    cubaan: (await db.select().from(cubaanKod).where(eq(cubaanKod.organisasi_id, o))).length,
    tetapan: (await db.select().from(tetapanHadir).where(eq(tetapanHadir.organisasi_id, o))).length,
  };
}

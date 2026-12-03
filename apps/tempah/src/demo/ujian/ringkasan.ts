// Helpers of the Tempah clone tests: snapshots and id-free projections of the Tempah rows of one organisation. Tests only.
// A projection replaces ids by names, so a copy can be compared with its template after the id map.

import { tarikhDiZon } from "@rangka/teras";
import { bacaTetapan, type Db, skema } from "@rangka/teras/pelayan";
import { tulisTetapanOrg } from "@rangka/teras/ujian";
import { asc, eq } from "drizzle-orm";
import { sumber, tempahan, tetapanTempah } from "../../db/skema";
import { anjakanDariAsal, anjakanHariBuka } from "../../domain/hariBuka";
import { tarikhGridDibuka } from "../../domain/paparan";
import { bacaTetapanTempah } from "../../servis/tetapan";

export interface ProyeksiTempahan {
  sumber: string;
  pemesan: string;
  pemutus: string | null;
  tajuk: string | null;
  catatan: string | null;
  status: string;
  sebabTolak: string | null;
  mula: number;
  tamat: number;
  dicipta: number;
  dikemas: number;
}

export interface ProyeksiSumber {
  namaMs: string;
  namaEn: string;
  jenis: string;
  kapasiti: number | null;
  aktif: boolean;
  dicipta: number;
  dikemas: number;
}

const banding = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Total order of projected tempahan: by sumber, start, end, status, title. Shifts keep this order. */
export function urutanTempahan(a: ProyeksiTempahan, b: ProyeksiTempahan): number {
  return (
    banding(a.sumber, b.sumber) ||
    a.mula - b.mula ||
    a.tamat - b.tamat ||
    banding(a.status, b.status) ||
    banding(a.tajuk ?? "", b.tajuk ?? "")
  );
}

const namaSumber = (s: { nama_ms: string; nama_en: string; jenis: string }): string =>
  `${s.nama_ms}|${s.nama_en}|${s.jenis}`;

export async function proyeksiTempahan(db: Db, organisasiId: string): Promise<ProyeksiTempahan[]> {
  const semuaSumber = await db.select().from(sumber).where(eq(sumber.organisasi_id, organisasiId));
  const nama = new Map(semuaSumber.map((s) => [s.id, namaSumber(s)]));
  const pengguna = new Map(
    (await db.select({ id: skema.pengguna.id, name: skema.pengguna.name }).from(skema.pengguna)).map((p) => [
      p.id,
      p.name,
    ]),
  );
  const baris = await db.select().from(tempahan).where(eq(tempahan.organisasi_id, organisasiId));
  return baris
    .map((t) => ({
      sumber: nama.get(t.sumber_id) ?? `(sumber of another organisation: ${t.sumber_id})`,
      pemesan: pengguna.get(t.pengguna_id) ?? `(unknown: ${t.pengguna_id})`,
      pemutus:
        t.diputuskan_oleh === null ? null : (pengguna.get(t.diputuskan_oleh) ?? `(unknown: ${t.diputuskan_oleh})`),
      tajuk: t.tajuk,
      catatan: t.catatan,
      status: t.status,
      sebabTolak: t.sebab_tolak,
      mula: t.mula,
      tamat: t.tamat,
      dicipta: t.dicipta_pada,
      dikemas: t.dikemas_kini_pada,
    }))
    .sort(urutanTempahan);
}

export async function proyeksiSumber(db: Db, organisasiId: string): Promise<ProyeksiSumber[]> {
  const baris = await db.select().from(sumber).where(eq(sumber.organisasi_id, organisasiId));
  return baris
    .map((s) => ({
      namaMs: s.nama_ms,
      namaEn: s.nama_en,
      jenis: s.jenis,
      kapasiti: s.kapasiti,
      aktif: s.aktif,
      dicipta: s.dicipta_pada,
      dikemas: s.dikemas_kini_pada,
    }))
    .sort((a, b) => banding(`${a.namaMs}|${a.namaEn}|${a.jenis}`, `${b.namaMs}|${b.namaEn}|${b.jenis}`));
}

/** Every Tempah row of one organisation as one string, for a byte-for-byte comparison before and after. */
export async function ringkasanTempah(db: Db, organisasiId: string): Promise<string> {
  return JSON.stringify({
    sumber: await db.select().from(sumber).where(eq(sumber.organisasi_id, organisasiId)).orderBy(asc(sumber.id)),
    tempahan: await db
      .select()
      .from(tempahan)
      .where(eq(tempahan.organisasi_id, organisasiId))
      .orderBy(asc(tempahan.id)),
    tetapan: await db.select().from(tetapanTempah).where(eq(tetapanTempah.organisasi_id, organisasiId)),
  });
}

/** Number of Tempah rows of one organisation. */
export async function kiraanTempah(
  db: Db,
  organisasiId: string,
): Promise<{ sumber: number; tempahan: number; tetapan: number }> {
  return {
    sumber: (await db.select().from(sumber).where(eq(sumber.organisasi_id, organisasiId))).length,
    tempahan: (await db.select().from(tempahan).where(eq(tempahan.organisasi_id, organisasiId))).length,
    tetapan: (await db.select().from(tetapanTempah).where(eq(tetapanTempah.organisasi_id, organisasiId))).length,
  };
}

/**
 * The whole local days a Tempah clone shifts by, worked out the way the clone's rule says (J17-2): the date the day
 * grid opens on at the copy's creation instant (`tarikhGridDibuka`), moved to the first open date, minus the local date
 * of the template's earliest tempahan; with no tempahan, minus the first open date of the seed day. Tests only.
 */
export async function hariAnjakTempah(db: Db, organisasiId: string, semai: number, sekarang: number): Promise<number> {
  const { zonMasa, waktuOperasi } = await bacaTetapan(db, organisasiId);
  const tempah = await bacaTetapanTempah(db, organisasiId);
  const [awal] = await db
    .select({ mula: tempahan.mula })
    .from(tempahan)
    .where(eq(tempahan.organisasi_id, organisasiId))
    .orderBy(asc(tempahan.mula))
    .limit(1);
  // Same rule as klon.ts (J17-2): the date the day grid opens on at the copy's creation instant.
  const tarikhKlon = tarikhGridDibuka({
    sekarang: new Date(sekarang),
    zon: zonMasa,
    waktuOperasi,
    panjangSlotMinit: tempah.panjangSlotMinit,
    hariKeHadapan: tempah.hariKeHadapan,
  }).tarikh;
  const hasil =
    awal === undefined
      ? anjakanHariBuka(tarikhDiZon(new Date(semai), zonMasa), tarikhKlon, waktuOperasi)
      : anjakanDariAsal(tarikhDiZon(new Date(awal.mula), zonMasa), tarikhKlon, waktuOperasi);
  if (hasil === null) throw new Error("the test template has no open weekday");
  return hasil;
}

/** Set the time zone of an organisation, keeping its other skeleton settings. */
export async function tetapZon(db: Db, organisasiId: string, zon: string): Promise<void> {
  const semasa = await bacaTetapan(db, organisasiId);
  await tulisTetapanOrg(db, organisasiId, { ...semasa, zonMasa: zon });
}

/** True when two blocking tempahan of one sumber overlap (half-open intervals). Independent of the service code. */
export function adaBertindih(baris: readonly ProyeksiTempahan[]): boolean {
  const menyekat = baris.filter((b) => b.status === "menunggu" || b.status === "diluluskan");
  for (const [i, a] of menyekat.entries()) {
    for (const b of menyekat.slice(i + 1)) {
      if (a.sumber === b.sumber && a.mula < b.tamat && b.mula < a.tamat) return true;
    }
  }
  return false;
}

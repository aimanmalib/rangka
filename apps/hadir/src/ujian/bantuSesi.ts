// Helpers shared by the tests of the sesi service (sesi, sesiTutup, sesiBaca). Tests only. Invented data only.
// Nothing here asserts a default from `konfig.json`: limits are passed in, a sesi type is taken from the loaded
// settings, and "a different value" is derived from the config bounds.

import type { Db } from "@rangka/teras/pelayan";
import { senaraiAudit, skema } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import { cubaanKod, jangkaan, kehadiran, kodTetingkap, sesiHadir } from "../db/skema";
import type { ParamBukaSesi } from "../servis/sesi";
import { bukaSesi } from "../servis/sesi";
import type { RekodSesi } from "../servis/sesiTutup";
import { simpanTetapanHadir } from "../servis/tetapan";
import { hadTetapanHadir, type TetapanHadir, tetapanHadirLalai } from "../tetapan/skema";
import type { OrganisasiContoh } from "./fixture";

/** The test clock: a fixed instant, far from now. */
export const T = Date.UTC(2030, 0, 1, 8, 0, 0);
export const MINIT = 60_000;

/** Parameters the tests pass instead of reading config: title limit and sesi length bounds. */
export const HAD_TAJUK = 20;
export const HAD_PANJANG = { min: 5, maks: 90 } as const;
/** A planned length inside `HAD_PANJANG`. */
export const PANJANG = 30;

/** A sesi type that exists in the loaded settings, whatever they are. */
export const JENIS = tetapanHadirLalai.jenisSesi[0]?.kunci ?? "";

/** A code written straight into `kod_tetingkap` by the tests (the services never read it here). */
export const KOD_UJIAN = "908172";

export function paramBuka(o: OrganisasiContoh, ganti: Partial<ParamBukaSesi> = {}): ParamBukaSesi {
  return {
    organisasiId: o.id,
    aktorId: o.staf,
    tajuk: "Kelas Bahasa",
    jenis: JENIS,
    panjangMinit: PANJANG,
    jangkaan: { pengguna: [] },
    sekarang: T,
    panjangTajukMaks: HAD_TAJUK,
    hadPanjangSesi: HAD_PANJANG,
    ...ganti,
  };
}

/** Open a sesi that must succeed. */
export async function bukaOk(db: Db, o: OrganisasiContoh, ganti: Partial<ParamBukaSesi> = {}): Promise<RekodSesi> {
  const hasil = await bukaSesi(db, paramBuka(o, ganti));
  if (!hasil.ok) throw new Error(`bukaOk: ${hasil.ralat}`);
  return hasil.sesi;
}

/** Settings of `asas` with every copied value (and the default length) changed to a different value inside the config bounds. */
export function tetapanBerlainan(asas: TetapanHadir): TetapanHadir {
  const lain = (n: number, had: { min: number; maks: number }) => (n === had.min ? had.maks : had.min);
  const h = hadTetapanHadir;
  return {
    ...asas,
    panjangKod: lain(asas.panjangKod, h.panjangKod),
    saatPutaran: lain(asas.saatPutaran, h.saatPutaran),
    grace: asas.grace === 1 ? 0 : 1,
    hadSalah: lain(asas.hadSalah, h.hadSalah),
    saatKunci: lain(asas.saatKunci, h.saatKunci),
    lewatMinit: lain(asas.lewatMinit, h.lewatMinit),
    panjangSesiMinit: lain(asas.panjangSesiMinit, h.panjangSesiMinit),
  };
}

/** Save Hadir settings as the organisation's pentadbir; throws when refused. */
export async function simpanTetapan(db: Db, o: OrganisasiContoh, data: TetapanHadir): Promise<void> {
  const hasil = await simpanTetapanHadir(db, { organisasiId: o.id, aktorId: o.pentadbir, data, sekarang: new Date(T) });
  if (!hasil.ok) throw new Error("simpanTetapan: refused");
}

/** The six copied values, from a sesi row or from settings. */
export function enamNilai(b: RekodSesi | TetapanHadir) {
  return "panjang_kod" in b
    ? {
        panjangKod: b.panjang_kod,
        saatPutaran: b.saat_putaran,
        grace: b.grace,
        hadSalah: b.had_salah,
        saatKunci: b.saat_kunci,
        lewatMinit: b.lewat_minit,
      }
    : {
        panjangKod: b.panjangKod,
        saatPutaran: b.saatPutaran,
        grace: b.grace,
        hadSalah: b.hadSalah,
        saatKunci: b.saatKunci,
        lewatMinit: b.lewatMinit,
      };
}

export async function masukKod(db: Db, sesi: RekodSesi, tetingkap = 0): Promise<void> {
  await db.insert(kodTetingkap).values({
    sesi_id: sesi.id,
    tetingkap,
    organisasi_id: sesi.organisasi_id,
    bermula_pada: sesi.mula + tetingkap * sesi.saat_putaran * 1000,
    kod: KOD_UJIAN,
    dicipta_pada: sesi.mula,
  });
}

export async function masukKehadiran(db: Db, sesi: RekodSesi, penggunaId: string): Promise<void> {
  await db.insert(kehadiran).values({
    id: `keh-${sesi.id}-${penggunaId}`,
    organisasi_id: sesi.organisasi_id,
    sesi_id: sesi.id,
    pengguna_id: penggunaId,
    status: "hadir",
    pada: sesi.mula,
    dijangka: true,
    manual: false,
    ditanda_oleh: null,
  });
}

export const bilKod = async (db: Db, sesiId: string) =>
  (await db.select().from(kodTetingkap).where(eq(kodTetingkap.sesi_id, sesiId))).length;

export const bilKehadiran = async (db: Db, sesiId: string) =>
  (await db.select().from(kehadiran).where(eq(kehadiran.sesi_id, sesiId))).length;

export async function bilSesi(db: Db): Promise<number> {
  return (await db.select().from(sesiHadir)).length;
}

export async function bacaBaris(db: Db, sesiId: string): Promise<RekodSesi> {
  const [b] = await db.select().from(sesiHadir).where(eq(sesiHadir.id, sesiId));
  if (!b) throw new Error(`no sesi ${sesiId}`);
  return b;
}

export async function idJangkaan(db: Db, sesiId: string): Promise<string[]> {
  const baris = await db.select().from(jangkaan).where(eq(jangkaan.sesi_id, sesiId));
  return baris.map((b) => b.pengguna_id).sort();
}

/** Audit entries of an organisation with this action. */
export async function auditTindakan(db: Db, orgId: string, tindakan: string) {
  return (await senaraiAudit(db, orgId, 1000)).filter((a) => a.tindakan === tindakan);
}

/** Every Hadir row and audit row of one organisation, serialised, to prove it is byte-identical afterwards. */
export async function salinanOrg(db: Db, orgId: string): Promise<string> {
  return JSON.stringify([
    await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, orgId)),
    await db.select().from(jangkaan).where(eq(jangkaan.organisasi_id, orgId)),
    await db.select().from(kehadiran).where(eq(kehadiran.organisasi_id, orgId)),
    await db.select().from(kodTetingkap).where(eq(kodTetingkap.organisasi_id, orgId)),
    await db.select().from(cubaanKod).where(eq(cubaanKod.organisasi_id, orgId)),
    await db.select().from(skema.audit).where(eq(skema.audit.organisasi_id, orgId)),
  ]);
}

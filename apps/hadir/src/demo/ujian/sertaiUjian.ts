// Fixture of the join tests (demo R11). Tests only. Invented data only.
// The template is seeded by the real seeds (`semaiTemplatHadir`); live copies are made by the real start step
// (`mulaTenanBaharu` with the Hadir part), never by raw inserts. Only the NON-demo organisation is inserted by hand,
// because the point of it is that no marker row exists.

import { randomUUID } from "node:crypto";
import { type Db, mulaTenanBaharu, skema } from "@rangka/teras/pelayan";
import { ciptaRawakUjian, tetapanKlonUjian, tetapkanTamatDemoUji } from "@rangka/teras/ujian/demo";
import { asc, eq } from "drizzle-orm";
import { sesiHadir } from "../../db/skema";
import { dbUjianHadir } from "../../db/ujian";
import { demoHadir } from "../index";
import { semaiTemplatHadir } from "./fixture";

/** Fixed instants, so no test depends on the date it runs on. */
export const SEMAI_SERTAI = Date.UTC(2030, 0, 7, 6, 0, 0);
export const SEKARANG_SERTAI = SEMAI_SERTAI + 2 * 86_400_000;

export interface SalinanSertai {
  organisasiId: string;
  slug: string;
  tamatPada: number;
  /** A sesi that belongs to this organisation. */
  sesiId: string;
}

export interface FixtureSertai {
  db: Db;
  templat: { organisasiId: string; slug: string; sesiId: string };
  /** Two live copies. */
  a: SalinanSertai;
  b: SalinanSertai;
  /** A copy whose `tamat_pada` was moved before `SEKARANG_SERTAI`. */
  luput: SalinanSertai;
  /** A non-demo organisation with a sesi. */
  biasa: SalinanSertai;
}

async function sesiPertama(db: Db, organisasiId: string) {
  const [baris] = await db
    .select()
    .from(sesiHadir)
    .where(eq(sesiHadir.organisasi_id, organisasiId))
    .orderBy(asc(sesiHadir.id))
    .limit(1);
  if (baris === undefined) throw new Error("the seeded template has no sesi");
  return baris;
}

export async function sediaSertai(): Promise<FixtureSertai> {
  const db = await dbUjianHadir();
  const templat = await semaiTemplatHadir(db, SEMAI_SERTAI);
  const sesiTemplat = await sesiPertama(db, templat.organisasiId);

  let benih = 0;
  const salin = async (): Promise<SalinanSertai> => {
    benih += 1;
    const hasil = await mulaTenanBaharu(db, {
      templat: { organisasiId: templat.organisasiId, disemaiPada: templat.disemaiPada },
      bahagian: demoHadir,
      sekarang: SEKARANG_SERTAI,
      rawak: ciptaRawakUjian(benih),
      baruId: randomUUID,
      tetapan: { ...tetapanKlonUjian, bilTenanMaks: 100 },
      peranan: "staf",
    });
    if (hasil.jenis !== "ok") throw new Error("the fixture copy was refused");
    const sesi = await sesiPertama(db, hasil.tenan.organisasiId);
    return { ...hasil.tenan, sesiId: sesi.id };
  };

  const a = await salin();
  const b = await salin();
  const luputAsal = await salin();
  await tetapkanTamatDemoUji(db, luputAsal.slug, SEKARANG_SERTAI - 1000);
  const luput = { ...luputAsal, tamatPada: SEKARANG_SERTAI - 1000 };

  // An ordinary organisation: no `demo_organisasi` row, a sesi of its own (a copy of a template sesi row).
  const biasaId = randomUUID();
  const biasaSlug = "biasa-ujian-sertai";
  await db.insert(skema.organisasi).values({ id: biasaId, slug: biasaSlug, nama: "Ujian Biasa" });
  const sesiBiasaId = randomUUID();
  await db.insert(sesiHadir).values({ ...sesiTemplat, id: sesiBiasaId, organisasi_id: biasaId });

  return {
    db,
    templat: { organisasiId: templat.organisasiId, slug: templat.slug, sesiId: sesiTemplat.id },
    a,
    b,
    luput,
    biasa: { organisasiId: biasaId, slug: biasaSlug, tamatPada: 0, sesiId: sesiBiasaId },
  };
}

/** The check-in path a projector shows for a sesi. */
export const laluanSesi = (lokal: string, slug: string, sesiId: string): string =>
  `/${lokal}/o/${slug}/hadir/${sesiId}`;

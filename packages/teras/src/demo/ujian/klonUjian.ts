// Helpers shared by the clone tests of teras, Tempah and Hadir (demo tasks 5 to 7). Tests only. Invented values only.
// No default of the demo settings is used: the tests pass their own small values.

import { randomUUID } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import type { Db } from "../../db/sambung";
import * as skema from "../../db/skema";
import { type BahagianDemoAplikasi, type HasilKlon, klonTenan } from "../klon";
import type { TemplatDisemai } from "./templat";

const { ahli, akaun, audit, organisasi, pengesahan, pengguna, sesi, tetapan } = skema;

/** Settings values for a clone in a test (the real ones come from the demo settings file). */
export const tetapanKlonUjian = {
  awalanSlug: "uji-",
  panjangRawakByte: 10,
  umurJam: 5,
  domainEmel: "demo.invalid",
} as const;

// One counter for the whole process, shared by every source this function returns. Tests often make a fresh source
// per clone while all tests of a file share one database, so a per-source counter would repeat the same bytes.
let panggilan = 0;

/**
 * A deterministic random source for the slug: every call, on any source made here, returns other bytes (the shared
 * call counter is written into the first four bytes), so two clones never get the same slug. A test that wants a
 * slug collision passes its own fixed source (for example all zero bytes).
 */
export function ciptaRawakUjian(benih: number): (bait: number) => Uint8Array {
  return (bait) => {
    panggilan += 1;
    const hasil = new Uint8Array(bait);
    let keadaan = (benih ^ (panggilan * 2654435761)) >>> 0;
    for (let i = 0; i < bait; i++) {
      if (i < 4) {
        hasil[i] = (panggilan >>> (8 * (3 - i))) & 255;
      } else {
        keadaan = (Math.imul(keadaan, 1664525) + 1013904223) >>> 0;
        hasil[i] = keadaan >>> 24;
      }
    }
    return hasil;
  };
}

/** Clone a template with a repeatable random source and a fresh id source (shared by the Tempah and Hadir tests). */
export function klonUji(
  db: Db,
  templat: TemplatDisemai,
  bahagian: BahagianDemoAplikasi,
  opsyen: { sekarang: number; benih: number; kunciTemplat?: string },
): Promise<HasilKlon> {
  return klonTenan(db, {
    templat: { organisasiId: templat.organisasiId, disemaiPada: templat.disemaiPada },
    ...(opsyen.kunciTemplat === undefined ? {} : { kunciTemplat: opsyen.kunciTemplat }),
    sekarang: opsyen.sekarang,
    rawak: ciptaRawakUjian(opsyen.benih),
    baruId: randomUUID,
    tetapan: tetapanKlonUjian,
    bahagian,
  });
}

/** An app part that copies nothing and deletes nothing (teras tests). */
export const bahagianKosong: BahagianDemoAplikasi = {
  aplikasi: "ujian",
  klon: async () => {},
  padam: async () => {},
};

/** The teras tables a clone or a sweep may touch or must leave alone. */
export const jadualTeras = {
  organisasi,
  pengguna,
  ahli,
  tetapan,
  akaun,
  sesi,
  audit,
  pengesahan,
  demoTemplat: skema.demoTemplat,
  demoOrganisasi: skema.demoOrganisasi,
  demoPengguna: skema.demoPengguna,
  demoHad: skema.demoHad,
} as const;

/** Number of rows of the teras tables a clone may touch or must leave alone. */
export async function kiraanTeras(db: Db): Promise<Record<string, number>> {
  const hasil: Record<string, number> = {};
  for (const [nama, t] of Object.entries(jadualTeras)) hasil[nama] = (await db.select().from(t)).length;
  return hasil;
}

/** Every teras row of one organisation as one string, for a byte-for-byte comparison before and after a clone. */
export async function ringkasanTeras(db: Db, organisasiId: string): Promise<string> {
  const org = await db.select().from(organisasi).where(eq(organisasi.id, organisasiId));
  const tp = await db.select().from(tetapan).where(eq(tetapan.organisasi_id, organisasiId));
  const anggota = await db
    .select({ ahli, pengguna })
    .from(ahli)
    .innerJoin(pengguna, eq(pengguna.id, ahli.pengguna_id))
    .where(eq(ahli.organisasi_id, organisasiId))
    .orderBy(asc(pengguna.id));
  return JSON.stringify({ org, tp, anggota });
}

/** Members of an organisation as `peranan|nama` strings, sorted (a multiset that does not depend on ids). */
export async function anggotaIkutNama(db: Db, organisasiId: string): Promise<string[]> {
  const baris = await db
    .select({ peranan: ahli.peranan, nama: pengguna.name })
    .from(ahli)
    .innerJoin(pengguna, eq(pengguna.id, ahli.pengguna_id))
    .where(eq(ahli.organisasi_id, organisasiId));
  return baris.map((b) => `${b.peranan}|${b.nama}`).sort();
}

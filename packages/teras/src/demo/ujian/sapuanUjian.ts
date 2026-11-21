// Shared scenario of the app sweep tests (demo task 8, Tempah and Hadir): two real clones of the real template, one of
// them expired, `bersihLuput` with the app's own part, then checks that only the expired tenant is gone. Tests only.
// It imports vitest, so it is kept apart from the other helpers.

import { eq, inArray } from "drizzle-orm";
import { expect } from "vitest";
import type { Db } from "../../db/sambung";
import { ahli, akaun, audit, demoOrganisasi, demoPengguna, organisasi, pengguna, sesi } from "../../db/skema";
import { bersihLuput } from "../bersih";
import type { BahagianDemoAplikasi } from "../klon";
import { buatTenanUji } from "./bersihUjian";
import { ringkasanTeras } from "./klonUjian";
import type { TemplatDisemai } from "./templat";

const MS_JAM = 3_600_000;

export interface PilihanSapuanApl {
  templat: TemplatDisemai;
  bahagian: BahagianDemoAplikasi;
  /** The clone instant (epoch ms). */
  sekarang: number;
  /** Number of app rows of one organisation (all the app's tables together). */
  kiraan: (organisasiId: string) => Promise<number>;
  /** Every app row of one organisation as one string. */
  ringkasan: (organisasiId: string) => Promise<string>;
  benih: number;
}

export async function ujiSapuanAplikasi(db: Db, p: PilihanSapuanApl): Promise<void> {
  const { templat, bahagian, sekarang } = p;
  const luput = await buatTenanUji(db, { templat, bahagian, sekarang, tamat: sekarang + MS_JAM, benih: p.benih });
  const hidup = await buatTenanUji(db, {
    templat,
    bahagian,
    sekarang,
    tamat: sekarang + 100 * MS_JAM,
    benih: p.benih + 1,
  });
  const org = luput.organisasiId;
  const penggunaLuput = [...luput.pengguna.values()].flat();
  expect(penggunaLuput.length).toBeGreaterThan(0);
  expect(await p.kiraan(luput.organisasiId)).toBeGreaterThan(0);

  const sebelum = {
    hidupTeras: await ringkasanTeras(db, hidup.organisasiId),
    hidupApl: await p.ringkasan(hidup.organisasiId),
    templatTeras: await ringkasanTeras(db, templat.organisasiId),
    templatApl: await p.ringkasan(templat.organisasiId),
    auditTemplat: (await db.select().from(audit).where(eq(audit.organisasi_id, templat.organisasiId))).length,
  };

  const hasil = await bersihLuput(db, { bahagian, sekarang: sekarang + 2 * MS_JAM });

  expect(hasil).toEqual({ bil: 1 });
  expect(await p.kiraan(org)).toBe(0);
  expect(await db.select().from(organisasi).where(eq(organisasi.id, org))).toHaveLength(0);
  expect(await db.select().from(demoOrganisasi).where(eq(demoOrganisasi.organisasi_id, org))).toHaveLength(0);
  expect(await db.select().from(demoPengguna).where(eq(demoPengguna.organisasi_id, org))).toHaveLength(0);
  expect(await db.select().from(ahli).where(eq(ahli.organisasi_id, org))).toHaveLength(0);
  expect(await db.select().from(pengguna).where(inArray(pengguna.id, penggunaLuput))).toHaveLength(0);
  expect(await db.select().from(sesi).where(inArray(sesi.userId, penggunaLuput))).toHaveLength(0);
  expect(await db.select().from(akaun).where(inArray(akaun.userId, penggunaLuput))).toHaveLength(0);

  expect(await ringkasanTeras(db, hidup.organisasiId)).toBe(sebelum.hidupTeras);
  expect(await p.ringkasan(hidup.organisasiId)).toBe(sebelum.hidupApl);
  expect(await ringkasanTeras(db, templat.organisasiId)).toBe(sebelum.templatTeras);
  expect(await p.ringkasan(templat.organisasiId)).toBe(sebelum.templatApl);

  const tamat = (await db.select().from(audit).where(eq(audit.organisasi_id, templat.organisasiId))).filter(
    (a) => a.tindakan === "demo.tamat",
  );
  expect(tamat.at(-1)?.butiran).toEqual({ aplikasi: bahagian.aplikasi, bil: 1, sebab: "luput" });
  expect(
    (await db.select().from(audit).where(eq(audit.organisasi_id, templat.organisasiId))).length - sebelum.auditTemplat,
  ).toBe(1);
}

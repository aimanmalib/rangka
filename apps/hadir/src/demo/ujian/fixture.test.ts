// The Hadir demo template fixture seeds through the real seeds and is idempotent (demo task 4).

import { type Db, skema } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { jangkaan, kehadiran, sesiHadir } from "../../db/skema";
import { dbUjianHadir } from "../../db/ujian";
import { aplikasiTemplatHadir } from "../index";
import { semaiTemplatHadir } from "./fixture";

const SEKARANG = Date.UTC(2030, 0, 7, 6, 0, 0);
const LEWAT = SEKARANG + 5 * 60_000;

async function bilangan(db: Db) {
  return {
    organisasi: (await db.select().from(skema.organisasi)).length,
    pengguna: (await db.select().from(skema.pengguna)).length,
    ahli: (await db.select().from(skema.ahli)).length,
    audit: (await db.select().from(skema.audit)).length,
    templat: (await db.select().from(skema.demoTemplat)).length,
    sesi: (await db.select().from(sesiHadir)).length,
    jangkaan: (await db.select().from(jangkaan)).length,
    kehadiran: (await db.select().from(kehadiran)).length,
  };
}

describe("semaiTemplatHadir", { timeout: 120_000 }, () => {
  it("seeds the organisation, its members, the Hadir data and the demo_templat row", async () => {
    const db = await dbUjianHadir();
    const hasil = await semaiTemplatHadir(db, SEKARANG);

    const [org] = await db.select().from(skema.organisasi).where(eq(skema.organisasi.slug, hasil.slug));
    expect(org?.id).toBe(hasil.organisasiId);
    expect(hasil.disemaiPada).toBe(SEKARANG);

    const kira = await bilangan(db);
    expect(kira.sesi).toBeGreaterThan(0);
    expect(kira.kehadiran).toBeGreaterThan(0);
    expect(kira.ahli).toBeGreaterThan(1);
    expect(await db.select().from(skema.demoTemplat)).toEqual([
      { aplikasi: aplikasiTemplatHadir, organisasi_id: hasil.organisasiId, disemai_pada: SEKARANG },
    ]);
  });

  it("a second call adds nothing and keeps the first seed instant", async () => {
    const db = await dbUjianHadir();
    const pertama = await semaiTemplatHadir(db, SEKARANG);
    const sebelum = await bilangan(db);

    const kedua = await semaiTemplatHadir(db, LEWAT);

    expect(kedua).toEqual(pertama);
    expect(await bilangan(db)).toEqual(sebelum);
  });
});

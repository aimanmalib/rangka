// The Tempah demo template fixture seeds through the real seeds and is idempotent (demo task 4).

import { type Db, skema } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { sumber, tempahan } from "../../db/skema";
import { dbUjianTempah } from "../../db/ujian";
import { aplikasiTemplatTempah } from "../index";
import { semaiTemplatTempah } from "./fixture";

const SEKARANG = Date.UTC(2030, 0, 7, 6, 0, 0); // a Monday morning
const LEWAT = SEKARANG + 3 * 86_400_000;

async function bilangan(db: Db) {
  return {
    organisasi: (await db.select().from(skema.organisasi)).length,
    pengguna: (await db.select().from(skema.pengguna)).length,
    ahli: (await db.select().from(skema.ahli)).length,
    audit: (await db.select().from(skema.audit)).length,
    templat: (await db.select().from(skema.demoTemplat)).length,
    sumber: (await db.select().from(sumber)).length,
    tempahan: (await db.select().from(tempahan)).length,
  };
}

describe("semaiTemplatTempah", { timeout: 120_000 }, () => {
  it("seeds the organisation, its members, the Tempah data and the demo_templat row", async () => {
    const db = await dbUjianTempah();
    const hasil = await semaiTemplatTempah(db, SEKARANG);

    const [org] = await db.select().from(skema.organisasi).where(eq(skema.organisasi.slug, hasil.slug));
    expect(org?.id).toBe(hasil.organisasiId);
    expect(hasil.disemaiPada).toBe(SEKARANG);

    const kira = await bilangan(db);
    expect(kira.sumber).toBeGreaterThan(0);
    expect(kira.tempahan).toBeGreaterThan(0);
    expect(kira.ahli).toBeGreaterThan(1);
    expect(await db.select().from(skema.demoTemplat)).toEqual([
      { aplikasi: aplikasiTemplatTempah, organisasi_id: hasil.organisasiId, disemai_pada: SEKARANG },
    ]);
  });

  it("a second call adds nothing and keeps the first seed instant", async () => {
    const db = await dbUjianTempah();
    const pertama = await semaiTemplatTempah(db, SEKARANG);
    const sebelum = await bilangan(db);

    const kedua = await semaiTemplatTempah(db, LEWAT);

    expect(kedua).toEqual(pertama);
    expect(await bilangan(db)).toEqual(sebelum);
  });
});

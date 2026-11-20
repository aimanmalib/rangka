// Tempah part of the demo clone (demo task 6): D2 on Tempah rows, D3 (whole-day shift keeps order, durations and local clock
// time, and no two blocking tempahan overlap in the copy) and the removal by `padam`. Validates demo R2, R4.
// The template is made by the real seeds (`semaiTemplatTempah`). The zone is set to a zone without clock changes so the
// whole-day shift can be undone exactly; the property test covers zones with clock changes.

import { anjakHariTempatan, bacaanTempatan, hariPenuh } from "@rangka/teras";
import type { BahagianDemoAplikasi, Db } from "@rangka/teras/pelayan";
import { skema } from "@rangka/teras/pelayan";
import { buatPengguna, zonUjian } from "@rangka/teras/ujian";
import { klonUji, type TemplatDisemai } from "@rangka/teras/ujian/demo";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { sumber, tempahan, tetapanTempah } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { demoTempah } from "./index";
import { type HasilKlonTempah, klonTempah } from "./klon";
import { semaiTemplatTempah } from "./ujian/fixture";
import {
  adaBertindih,
  kiraanTempah,
  proyeksiSumber,
  proyeksiTempahan,
  ringkasanTempah,
  tetapZon,
} from "./ujian/ringkasan";

const MS_SEHARI = 86_400_000;
const MS_JAM = 3_600_000;
const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const SEKARANG = SEMAI + 40 * MS_SEHARI + 3 * MS_JAM + 777;
const ZON = zonUjian[0]; // Asia/Kuala_Lumpur: no clock changes
const MASA_HAD = 120_000;

let db: Db;
let templat: TemplatDisemai;

beforeAll(async () => {
  db = await dbUjianTempah();
  templat = await semaiTemplatTempah(db, SEMAI);
  await tetapZon(db, templat.organisasiId, ZON);
}, MASA_HAD);

function klon(opsyen: { sekarang?: number; seed?: number; bahagian?: BahagianDemoAplikasi } = {}) {
  return klonUji(db, templat, opsyen.bahagian ?? demoTempah, {
    sekarang: opsyen.sekarang ?? SEKARANG,
    benih: opsyen.seed ?? 1,
  });
}

describe("klon Tempah: D2 and D3", { timeout: MASA_HAD }, () => {
  it("D2: the copy equals the template after the id map and the undone shift; counts are equal; the template is unchanged", async () => {
    const sebelum = await ringkasanTempah(db, templat.organisasiId);
    const hari = hariPenuh(SEKARANG - SEMAI);
    const hasil = await klon();

    const lepas = (t: number) => anjakHariTempatan(t, -hari, ZON);
    const asal = await proyeksiTempahan(db, templat.organisasiId);
    const salinan = (await proyeksiTempahan(db, hasil.organisasiId)).map((t) => ({
      ...t,
      mula: lepas(t.mula),
      tamat: lepas(t.tamat),
      dicipta: lepas(t.dicipta),
      dikemas: lepas(t.dikemas),
    }));
    expect(asal.length).toBeGreaterThan(0);
    expect(salinan).toEqual(asal);

    const sumberAsal = await proyeksiSumber(db, templat.organisasiId);
    const sumberSalinan = (await proyeksiSumber(db, hasil.organisasiId)).map((s) => ({
      ...s,
      dicipta: lepas(s.dicipta),
      dikemas: lepas(s.dikemas),
    }));
    expect(sumberAsal.length).toBeGreaterThan(0);
    expect(sumberSalinan).toEqual(sumberAsal);

    expect(await kiraanTempah(db, hasil.organisasiId)).toEqual(await kiraanTempah(db, templat.organisasiId));
    const [tpAsal] = await db.select().from(tetapanTempah).where(eq(tetapanTempah.organisasi_id, templat.organisasiId));
    const [tpSalinan] = await db
      .select()
      .from(tetapanTempah)
      .where(eq(tetapanTempah.organisasi_id, hasil.organisasiId));
    expect(tpSalinan?.data).toEqual(tpAsal?.data);
    expect(await ringkasanTempah(db, templat.organisasiId)).toBe(sebelum);
  });

  it("D2: every copied row has a new id, the new organisation, and points only at rows and members of the copy", async () => {
    const hasil = await klon({ seed: 2 });
    const idAsal = new Set([
      ...(await db.select({ id: sumber.id }).from(sumber).where(eq(sumber.organisasi_id, templat.organisasiId))).map(
        (s) => s.id,
      ),
      ...(
        await db.select({ id: tempahan.id }).from(tempahan).where(eq(tempahan.organisasi_id, templat.organisasiId))
      ).map((t) => t.id),
    ]);
    const sumberBaharu = await db.select().from(sumber).where(eq(sumber.organisasi_id, hasil.organisasiId));
    const tempahanBaharu = await db.select().from(tempahan).where(eq(tempahan.organisasi_id, hasil.organisasiId));
    const idSumber = new Set(sumberBaharu.map((s) => s.id));
    const ahliBaharu = new Set([...hasil.pengguna.values()].flat());

    for (const s of sumberBaharu) expect(idAsal.has(s.id)).toBe(false);
    for (const t of tempahanBaharu) {
      expect(idAsal.has(t.id)).toBe(false);
      expect(idSumber.has(t.sumber_id)).toBe(true);
      expect(ahliBaharu.has(t.pengguna_id)).toBe(true);
      if (t.diputuskan_oleh !== null) expect(ahliBaharu.has(t.diputuskan_oleh)).toBe(true);
    }
  });

  it("D3: the shift is the same whole number of local days for every instant; order, durations and local clock times are kept; no blocking overlap", async () => {
    const hari = hariPenuh(SEKARANG - SEMAI);
    const hasil = await klon({ seed: 3 });
    const asal = await proyeksiTempahan(db, templat.organisasiId);
    const salinan = await proyeksiTempahan(db, hasil.organisasiId);

    expect(salinan.length).toBe(asal.length);
    for (const [i, a] of asal.entries()) {
      const b = salinan[i];
      expect(b?.tajuk).toBe(a.tajuk); // same order
      expect(b?.status).toBe(a.status);
      expect((b?.mula ?? 0) - a.mula).toBe(hari * MS_SEHARI);
      expect((b?.tamat ?? 0) - (b?.mula ?? 0)).toBe(a.tamat - a.mula);
      expect(bacaanTempatan(ZON, b?.mula ?? 0).minitHari).toBe(bacaanTempatan(ZON, a.mula).minitHari);
    }
    expect(adaBertindih(salinan)).toBe(false);
  });

  it("skips a tempahan whose booker is not a member of the template, and counts it", async () => {
    const [satuSumber] = await db.select().from(sumber).where(eq(sumber.organisasi_id, templat.organisasiId)).limit(1);
    expect(satuSumber).toBeDefined();
    const luar = "uji-bekas-ahli";
    await buatPengguna(db, luar);
    const sebelumKiraan = await kiraanTempah(db, templat.organisasiId);
    await db.insert(tempahan).values({
      id: "uji-tempahan-luar",
      organisasi_id: templat.organisasiId,
      sumber_id: satuSumber?.id ?? "",
      pengguna_id: luar,
      mula: Date.UTC(2031, 5, 1, 1, 0),
      tamat: Date.UTC(2031, 5, 1, 2, 0),
      tajuk: "Bekas ahli",
      catatan: null,
      status: "ditolak",
      sebab_tolak: null,
      diputuskan_oleh: null,
      dicipta_pada: SEMAI,
      dikemas_kini_pada: SEMAI,
    });
    try {
      let hasilApp: HasilKlonTempah | undefined;
      const bahagian: BahagianDemoAplikasi = {
        ...demoTempah,
        klon: async (tx, ctx) => {
          hasilApp = await klonTempah(tx, ctx);
        },
      };
      const hasil = await klon({ seed: 4, bahagian });

      expect(hasilApp?.dilangkau).toBe(1);
      expect(hasilApp?.tempahan).toBe(sebelumKiraan.tempahan);
      expect(hasilApp?.sumber).toBe(sebelumKiraan.sumber);
      const salinan = await proyeksiTempahan(db, hasil.organisasiId);
      expect(salinan.some((t) => t.tajuk === "Bekas ahli")).toBe(false);
      expect(salinan.length).toBe(sebelumKiraan.tempahan);
    } finally {
      await db.delete(tempahan).where(eq(tempahan.id, "uji-tempahan-luar"));
      await db.delete(skema.pengguna).where(eq(skema.pengguna.id, luar));
    }
  });
});

describe("padam Tempah", { timeout: MASA_HAD }, () => {
  it("removes exactly the Tempah rows of the given organisations; another clone and the template stay byte-identical", async () => {
    const a = await klon({ seed: 5 });
    const b = await klon({ seed: 6 });
    const ringkasanB = await ringkasanTempah(db, b.organisasiId);
    const ringkasanAsal = await ringkasanTempah(db, templat.organisasiId);
    expect((await kiraanTempah(db, a.organisasiId)).tempahan).toBeGreaterThan(0);

    await db.transaction((tx) => demoTempah.padam(tx, [a.organisasiId]));

    expect(await kiraanTempah(db, a.organisasiId)).toEqual({ sumber: 0, tempahan: 0, tetapan: 0 });
    expect(await ringkasanTempah(db, b.organisasiId)).toBe(ringkasanB);
    expect(await ringkasanTempah(db, templat.organisasiId)).toBe(ringkasanAsal);
    // Only the app rows go; the organisation is deleted by the sweep (task 8).
    const [org] = await db.select().from(skema.organisasi).where(eq(skema.organisasi.id, a.organisasiId));
    expect(org).toBeDefined();
  });

  it("does nothing for an empty list, and can remove several organisations at once", async () => {
    const a = await klon({ seed: 7 });
    const b = await klon({ seed: 8 });
    const sebelum = await ringkasanTempah(db, templat.organisasiId);

    await db.transaction((tx) => demoTempah.padam(tx, []));
    expect((await kiraanTempah(db, a.organisasiId)).tempahan).toBeGreaterThan(0);

    await db.transaction((tx) => demoTempah.padam(tx, [a.organisasiId, b.organisasiId]));
    expect(await kiraanTempah(db, a.organisasiId)).toEqual({ sumber: 0, tempahan: 0, tetapan: 0 });
    expect(await kiraanTempah(db, b.organisasiId)).toEqual({ sumber: 0, tempahan: 0, tetapan: 0 });
    expect(await ringkasanTempah(db, templat.organisasiId)).toBe(sebelum);
  });
});

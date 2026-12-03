// Tempah part of the demo clone (demo task 6): D2 on Tempah rows, D3 (whole-day shift keeps order, durations and local clock
// time, and no two blocking tempahan overlap in the copy) and the removal by `padam`. Validates demo R2, R4.
// The template is made by the real seeds (`semaiTemplatTempah`). The zone is set to a zone without clock changes so the
// whole-day shift can be undone exactly; the property test covers zones with clock changes.

import { anjakHariTempatan, bacaanTempatan } from "@rangka/teras";
import type { BahagianDemoAplikasi, Db } from "@rangka/teras/pelayan";
import { bacaTetapan, skema } from "@rangka/teras/pelayan";
import { buatPengguna, zonUjian } from "@rangka/teras/ujian";
import { klonUji, type TemplatDisemai } from "@rangka/teras/ujian/demo";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { sumber, tempahan, tetapanTempah } from "../db/skema";
import { dbUjianTempah } from "../db/ujian";
import { anjakanHariBuka, hariBuka } from "../domain/hariBuka";
import { tarikhGridDibuka } from "../domain/paparan";
import { janaSlot } from "../domain/slot";
import { bacaTetapanTempah } from "../servis/tetapan";
import { demoTempah } from "./index";
import { type HasilKlonTempah, klonTempah } from "./klon";
import { semaiTemplatTempah } from "./ujian/fixture";
import {
  adaBertindih,
  hariAnjakTempah,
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
    const hari = await hariAnjakTempah(db, templat.organisasiId, SEMAI, SEKARANG);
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
    const hari = await hariAnjakTempah(db, templat.organisasiId, SEMAI, SEKARANG);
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

describe("klon Tempah: day 0 is read from the earliest template tempahan", { timeout: MASA_HAD }, () => {
  async function klonDariSemai(semai: number, sekarang: number, kosongkan = false) {
    const d = await dbUjianTempah();
    const t = await semaiTemplatTempah(d, semai);
    await tetapZon(d, t.organisasiId, ZON);
    if (kosongkan) await d.delete(tempahan).where(eq(tempahan.organisasi_id, t.organisasiId));
    const awalAsal = (await proyeksiTempahan(d, t.organisasiId)).map((x) => bacaanTempatan(ZON, x.mula).tarikh).sort();
    const hasil = await klonUji(d, t, demoTempah, { sekarang, benih: 90 });
    const salinan = (await proyeksiTempahan(d, hasil.organisasiId))
      .map((x) => bacaanTempatan(ZON, x.mula).tarikh)
      .sort();
    return { d, t, hasil, awalAsal, salinan };
  }

  it("seeded at 14:00 local on an open Tuesday (day 0 is Wednesday), cloned on a Thursday: the copy starts on Thursday", async () => {
    const semai = Date.UTC(2030, 0, 8, 6, 0, 0);
    const sekarang = Date.UTC(2030, 0, 10, 3, 0, 0);
    const { awalAsal, salinan } = await klonDariSemai(semai, sekarang);
    expect(awalAsal[0]).toBe("2030-01-09");
    expect(salinan[0]).toBe("2030-01-10");
  });

  it("seeded at 06:00 local on an open Monday, cloned on a Saturday: the copy starts on the next Monday", async () => {
    const semai = Date.UTC(2030, 0, 6, 22, 0, 0);
    const sekarang = Date.UTC(2030, 0, 12, 3, 0, 0);
    const { awalAsal, salinan } = await klonDariSemai(semai, sekarang);
    expect(awalAsal[0]).toBe("2030-01-07");
    expect(salinan[0]).toBe("2030-01-14");
  });

  it("a template with no tempahan falls back to the first open date on or after the seed date", async () => {
    const semai = Date.UTC(2030, 0, 8, 6, 0, 0);
    const sekarang = Date.UTC(2030, 0, 10, 3, 0, 0);
    const { d, t, hasil, salinan } = await klonDariSemai(semai, sekarang, true);
    expect(salinan).toEqual([]);
    const { waktuOperasi } = await bacaTetapan(d, t.organisasiId);
    const hari = anjakanHariBuka("2030-01-08", "2030-01-10", waktuOperasi) ?? Number.NaN;
    const asal = await proyeksiSumber(d, t.organisasiId);
    const baharu = await proyeksiSumber(d, hasil.organisasiId);
    expect(asal.length).toBeGreaterThan(0);
    for (const [i, s] of asal.entries()) expect((baharu[i]?.dicipta ?? 0) - s.dicipta).toBe(hari * MS_SEHARI);
  });
});

describe("klon Tempah: day 0 lands on the date the day grid opens on", { timeout: MASA_HAD }, () => {
  it("the earliest tempahan of the copy is on the date the grid opens on at the clone instant, for every weekday and hour", async () => {
    const dbPagi = await dbUjianTempah();
    // Template seeded on a Monday at 05:00 local: the day-0 slots are still ahead, so day 0 is the seed date itself.
    const semaiPagi = Date.UTC(2030, 0, 6, 21, 0, 0);
    const templatPagi = await semaiTemplatTempah(dbPagi, semaiPagi);
    await tetapZon(dbPagi, templatPagi.organisasiId, ZON);
    const { waktuOperasi } = await bacaTetapan(dbPagi, templatPagi.organisasiId);
    const tempah = await bacaTetapanTempah(dbPagi, templatPagi.organisasiId);
    const awalAsal = Math.min(...(await proyeksiTempahan(dbPagi, templatPagi.organisasiId)).map((t) => t.mula));
    expect(bacaanTempatan(ZON, awalAsal).tarikh).toBe(bacaanTempatan(ZON, semaiPagi).tarikh);

    for (let i = 0; i < 9; i++) {
      const sekarang = semaiPagi + i * MS_SEHARI + 11 * MS_JAM + i * 12_345; // spread over weekdays and hours
      const hasil = await klonUji(dbPagi, templatPagi, demoTempah, { sekarang, benih: 20 + i });
      const salinan = await proyeksiTempahan(dbPagi, hasil.organisasiId);
      const sasaran = tarikhGridDibuka({
        sekarang: new Date(sekarang),
        zon: ZON,
        waktuOperasi,
        panjangSlotMinit: tempah.panjangSlotMinit,
        hariKeHadapan: tempah.hariKeHadapan,
      }).tarikh;
      const tarikh = salinan.map((t) => bacaanTempatan(ZON, t.mula).tarikh).sort();
      expect(tarikh[0]).toBe(sasaran);
      // the day-0 rows of benih.json are all on that first day
      expect(tarikh.filter((d) => d === sasaran).length).toBeGreaterThanOrEqual(3);
      expect(adaBertindih(salinan)).toBe(false);
    }
  });
});

describe("klon Tempah: day 0 after the last slot of the day has started (J17-2)", { timeout: MASA_HAD }, () => {
  const SEMAI_PAGI = Date.UTC(2030, 0, 6, 21, 0, 0); // Monday 05:00 local
  let dbJ: Db;
  let templatJ: TemplatDisemai;
  let waktuOperasi: Awaited<ReturnType<typeof bacaTetapan>>["waktuOperasi"];
  let tempah: Awaited<ReturnType<typeof bacaTetapanTempah>>;

  beforeAll(async () => {
    dbJ = await dbUjianTempah();
    templatJ = await semaiTemplatTempah(dbJ, SEMAI_PAGI);
    await tetapZon(dbJ, templatJ.organisasiId, ZON);
    waktuOperasi = (await bacaTetapan(dbJ, templatJ.organisasiId)).waktuOperasi;
    tempah = await bacaTetapanTempah(dbJ, templatJ.organisasiId);
  }, MASA_HAD);

  /** Local date of the earliest tempahan of a copy made at `sekarang`. */
  async function hariPertama(sekarang: number, benih: number): Promise<string | undefined> {
    const hasil = await klonUji(dbJ, templatJ, demoTempah, { sekarang, benih });
    const salinan = await proyeksiTempahan(dbJ, hasil.organisasiId);
    return salinan.map((t) => bacaanTempatan(ZON, t.mula).tarikh).sort()[0];
  }

  /** Start instant of the last slot of an open local date, read from the settings through `janaSlot`. */
  function mulaSlotAkhir(tarikh: string): number {
    const slot = janaSlot({
      tarikh,
      zon: ZON,
      waktuOperasi,
      panjangSlotMinit: tempah.panjangSlotMinit,
      hariKeHadapan: tempah.hariKeHadapan,
      sekarang: new Date(0),
    });
    const akhir = slot[slot.length - 1];
    if (akhir === undefined) throw new Error("the test day has no slot");
    return akhir.mula;
  }

  const RABU = "2030-01-09";
  const KHAMIS = "2030-01-10";
  const JUMAAT = "2030-01-11";
  const ISNIN_DEPAN = "2030-01-14";

  it("an open weekday before its last slot starts keeps day 0 on that day", async () => {
    expect(hariBuka(RABU, waktuOperasi)).toBe(true);
    expect(await hariPertama(mulaSlotAkhir(RABU) - 60_000, 31)).toBe(RABU);
  });

  it("an open weekday after its last slot started puts day 0 on the next open day", async () => {
    expect(hariBuka(KHAMIS, waktuOperasi)).toBe(true);
    expect(await hariPertama(mulaSlotAkhir(RABU), 32)).toBe(KHAMIS);
    expect(await hariPertama(mulaSlotAkhir(RABU) + 60_000, 33)).toBe(KHAMIS);
  });

  it("a Friday after hours puts day 0 on Monday", async () => {
    expect(hariBuka(JUMAAT, waktuOperasi)).toBe(true);
    expect(hariBuka("2030-01-12", waktuOperasi)).toBe(false);
    expect(await hariPertama(mulaSlotAkhir(JUMAAT) + 60_000, 34)).toBe(ISNIN_DEPAN);
  });

  it("a Saturday still puts day 0 on Monday", async () => {
    const sabtu = Date.UTC(2030, 0, 12, 3, 0, 0); // 11:00 local
    expect(await hariPertama(sabtu, 35)).toBe(ISNIN_DEPAN);
  });

  it("a template with no tempahan shifts the first open date of the seed to the same day 0", async () => {
    const d = await dbUjianTempah();
    const t = await semaiTemplatTempah(d, SEMAI_PAGI);
    await tetapZon(d, t.organisasiId, ZON);
    await d.delete(tempahan).where(eq(tempahan.organisasi_id, t.organisasiId));
    const sekarang = Date.UTC(2030, 0, 11, 15, 0, 0); // Friday 23:00 local
    const hasil = await klonUji(d, t, demoTempah, { sekarang, benih: 36 });
    const asal = await proyeksiSumber(d, t.organisasiId);
    const baharu = await proyeksiSumber(d, hasil.organisasiId);
    const hari = anjakanHariBuka("2030-01-07", ISNIN_DEPAN, waktuOperasi) ?? Number.NaN;
    expect(asal.length).toBeGreaterThan(0);
    for (const [i, s] of asal.entries()) expect((baharu[i]?.dicipta ?? 0) - s.dicipta).toBe(hari * MS_SEHARI);
  });
});

// Hadir part of the demo clone (demo task 7): D2 and D3 on Hadir rows (exact millisecond shift), the open sesi stays open,
// no code and no wrong-attempt counter are copied, and the immutability triggers hold. Validates demo R2.
// The template is made by the real seeds (`semaiTemplatHadir`).

import { type Db, skema } from "@rangka/teras/pelayan";
import { klonUji, type TemplatDisemai } from "@rangka/teras/ujian/demo";
import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { cubaanKod, kehadiran, kodTetingkap, sesiHadir, tetapanHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { keadaanBerkesan, tamatRancangan } from "../domain/keadaan";
import { demoHadir } from "./index";
import { semaiTemplatHadir } from "./ujian/fixture";
import { kiraanHadir, proyeksiJangkaan, proyeksiKehadiran, proyeksiSesi, ringkasanHadir } from "./ujian/ringkasan";

const MS_SEHARI = 86_400_000;
const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const SEKARANG = SEMAI + 5 * MS_SEHARI + 123_456;
const DELTA = SEKARANG - SEMAI;
const MASA_HAD = 120_000;

let db: Db;
let templat: TemplatDisemai;

beforeAll(async () => {
  db = await dbUjianHadir();
  templat = await semaiTemplatHadir(db, SEMAI);
}, MASA_HAD);

const klon = (benih: number) => klonUji(db, templat, demoHadir, { sekarang: SEKARANG, benih });

describe("klon Hadir: D2 and D3", { timeout: MASA_HAD }, () => {
  it("D2: the copy equals the template after the id map and the undone shift; counts are equal; the template is unchanged", async () => {
    const sebelum = await ringkasanHadir(db, templat.organisasiId);
    const hasil = await klon(1);

    const sesiAsal = await proyeksiSesi(db, templat.organisasiId);
    const sesiSalinan = (await proyeksiSesi(db, hasil.organisasiId)).map((s) => ({
      ...s,
      mula: s.mula - DELTA,
      tamat: s.tamat === null ? null : s.tamat - DELTA,
    }));
    expect(sesiAsal.length).toBeGreaterThan(0);
    expect(sesiSalinan).toEqual(sesiAsal);

    const kehadiranAsal = await proyeksiKehadiran(db, templat.organisasiId);
    const kehadiranSalinan = (await proyeksiKehadiran(db, hasil.organisasiId)).map((k) => ({
      ...k,
      pada: k.pada - DELTA,
    }));
    expect(kehadiranAsal.length).toBeGreaterThan(0);
    expect(kehadiranSalinan).toEqual(kehadiranAsal);

    const jangkaanAsal = await proyeksiJangkaan(db, templat.organisasiId);
    expect(jangkaanAsal.length).toBeGreaterThan(0);
    expect(await proyeksiJangkaan(db, hasil.organisasiId)).toEqual(jangkaanAsal);

    const kiraAsal = await kiraanHadir(db, templat.organisasiId);
    const kiraSalinan = await kiraanHadir(db, hasil.organisasiId);
    expect(kiraSalinan).toEqual({ ...kiraAsal, kod: 0, cubaan: 0 });

    const [tpAsal] = await db.select().from(tetapanHadir).where(eq(tetapanHadir.organisasi_id, templat.organisasiId));
    const [tpSalinan] = await db.select().from(tetapanHadir).where(eq(tetapanHadir.organisasi_id, hasil.organisasiId));
    expect(tpSalinan?.data).toEqual(tpAsal?.data);
    expect(await ringkasanHadir(db, templat.organisasiId)).toBe(sebelum);
  });

  it("D2: every copied row has a new id, the new organisation, and points only at rows and members of the copy", async () => {
    const hasil = await klon(2);
    const idAsal = new Set([
      ...(
        await db.select({ id: sesiHadir.id }).from(sesiHadir).where(eq(sesiHadir.organisasi_id, templat.organisasiId))
      ).map((s) => s.id),
      ...(
        await db.select({ id: kehadiran.id }).from(kehadiran).where(eq(kehadiran.organisasi_id, templat.organisasiId))
      ).map((k) => k.id),
    ]);
    const sesiBaharu = await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, hasil.organisasiId));
    const kehadiranBaharu = await db.select().from(kehadiran).where(eq(kehadiran.organisasi_id, hasil.organisasiId));
    const idSesi = new Set(sesiBaharu.map((s) => s.id));
    const ahliBaharu = new Set([...hasil.pengguna.values()].flat());

    for (const s of sesiBaharu) {
      expect(idAsal.has(s.id)).toBe(false);
      expect(ahliBaharu.has(s.pembuka_id)).toBe(true);
    }
    for (const k of kehadiranBaharu) {
      expect(idAsal.has(k.id)).toBe(false);
      expect(idSesi.has(k.sesi_id)).toBe(true);
      expect(ahliBaharu.has(k.pengguna_id)).toBe(true);
      if (k.ditanda_oleh !== null) expect(ahliBaharu.has(k.ditanda_oleh)).toBe(true);
    }
  });

  it("D3: every instant moves by exactly the delta, so order and every duration are kept", async () => {
    const hasil = await klon(3);
    const asal = await proyeksiSesi(db, templat.organisasiId);
    const salinan = await proyeksiSesi(db, hasil.organisasiId);
    expect(salinan.length).toBe(asal.length);
    for (const [i, a] of asal.entries()) {
      const b = salinan[i];
      expect(b?.tajuk).toBe(a.tajuk);
      expect((b?.mula ?? 0) - a.mula).toBe(DELTA);
      expect(b?.panjangMinit).toBe(a.panjangMinit);
      if (a.tamat === null) expect(b?.tamat).toBeNull();
      else expect((b?.tamat ?? 0) - a.tamat).toBe(DELTA);
    }
    const kAsal = await proyeksiKehadiran(db, templat.organisasiId);
    const kSalinan = await proyeksiKehadiran(db, hasil.organisasiId);
    for (const [i, a] of kAsal.entries()) {
      expect(kSalinan[i]?.sesi).toBe(a.sesi);
      expect(kSalinan[i]?.pengguna).toBe(a.pengguna);
      expect((kSalinan[i]?.pada ?? 0) - a.pada).toBe(DELTA);
    }
  });

  it("an open template sesi is open in the copy, with the same planned length and its planned end moved by the delta", async () => {
    const hasil = await klon(4);
    const asal = (await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, templat.organisasiId))).filter(
      (s) => s.status === "dibuka",
    );
    const salinan = await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, hasil.organisasiId));
    expect(asal.length).toBeGreaterThan(0);
    for (const a of asal) {
      const b = salinan.find((s) => s.tajuk === a.tajuk);
      expect(b?.status).toBe("dibuka");
      expect(b?.tamat).toBeNull();
      expect(b?.panjang_minit).toBe(a.panjang_minit);
      expect(tamatRancangan({ mula: b?.mula ?? 0, panjangMinit: b?.panjang_minit ?? 0 })).toBe(
        tamatRancangan({ mula: a.mula, panjangMinit: a.panjang_minit }) + DELTA,
      );
      const masaAsli = keadaanBerkesan({ status: a.status, mula: a.mula, panjangMinit: a.panjang_minit }, SEMAI);
      const masaSalinan = keadaanBerkesan(
        { status: "dibuka", mula: b?.mula ?? 0, panjangMinit: b?.panjang_minit ?? 0 },
        SEKARANG,
      );
      expect(masaAsli.jenis).toBe("dibuka");
      expect(masaSalinan.jenis).toBe("dibuka");
    }
    // A closed template sesi stays closed.
    for (const a of (await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, templat.organisasiId))).filter(
      (s) => s.status === "ditutup",
    )) {
      expect(salinan.find((s) => s.tajuk === a.tajuk)?.status).toBe("ditutup");
    }
  });

  it("copies no code and no wrong-attempt counter, even when the template holds some", async () => {
    const [satuSesi] = await db
      .select()
      .from(sesiHadir)
      .where(eq(sesiHadir.organisasi_id, templat.organisasiId))
      .limit(1);
    const [ahliSatu] = await db
      .select({ id: skema.ahli.pengguna_id })
      .from(skema.ahli)
      .where(eq(skema.ahli.organisasi_id, templat.organisasiId))
      .limit(1);
    expect(satuSesi).toBeDefined();
    const sesiId = satuSesi?.id ?? "";
    const penggunaId = ahliSatu?.id ?? "";
    const tetingkap = 987_654;
    // Set up one code and one counter in the template (removed again below; neither table has a delete trigger).
    await db.insert(kodTetingkap).values({
      sesi_id: sesiId,
      tetingkap,
      organisasi_id: templat.organisasiId,
      bermula_pada: SEMAI,
      kod: "123456",
      dicipta_pada: SEMAI,
    });
    const tambah = await db
      .insert(cubaanKod)
      .values({
        sesi_id: sesiId,
        pengguna_id: penggunaId,
        organisasi_id: templat.organisasiId,
        bil: 2,
        kunci_hingga: null,
        dikemas_kini_pada: SEMAI,
      })
      .onConflictDoNothing();
    try {
      expect((await kiraanHadir(db, templat.organisasiId)).kod).toBeGreaterThan(0);
      expect((await kiraanHadir(db, templat.organisasiId)).cubaan).toBeGreaterThan(0);
      const sebelum = await ringkasanHadir(db, templat.organisasiId);

      const hasil = await klon(5);

      const kira = await kiraanHadir(db, hasil.organisasiId);
      expect(kira.kod).toBe(0);
      expect(kira.cubaan).toBe(0);
      expect(await ringkasanHadir(db, templat.organisasiId)).toBe(sebelum);
    } finally {
      await db.delete(kodTetingkap).where(and(eq(kodTetingkap.sesi_id, sesiId), eq(kodTetingkap.tetingkap, tetingkap)));
      if (tambah.rowsAffected > 0) {
        await db.delete(cubaanKod).where(and(eq(cubaanKod.sesi_id, sesiId), eq(cubaanKod.pengguna_id, penggunaId)));
      }
    }
  });

  it("keeps the immutability triggers: a kehadiran of the copy still cannot be updated", async () => {
    const hasil = await klon(6);
    const [baris] = await db.select().from(kehadiran).where(eq(kehadiran.organisasi_id, hasil.organisasiId)).limit(1);
    expect(baris).toBeDefined();
    await expect(
      db
        .update(kehadiran)
        .set({ pada: 1 })
        .where(eq(kehadiran.id, baris?.id ?? "")),
    ).rejects.toThrow();
    const [lepas] = await db
      .select()
      .from(kehadiran)
      .where(eq(kehadiran.id, baris?.id ?? ""));
    expect(lepas?.pada).toBe(baris?.pada);
  });
});

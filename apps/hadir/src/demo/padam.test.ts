// Removal of a demo tenant's Hadir rows and the demo exemption of the kehadiran delete trigger (demo task 7, migration
// `0002_pemicu-demo`). Validates demo R4 and keeps Hadir R7: outside a demo tenant a non-manual kehadiran can never be
// deleted, and a kehadiran can never be updated anywhere.
// The template is made by the real seeds. A "normal organisation" is a clone whose demo marker has been removed.

import { type Db, skema } from "@rangka/teras/pelayan";
import { buatPenggunaDanAhli } from "@rangka/teras/ujian";
import { klonUji, type TemplatDisemai } from "@rangka/teras/ujian/demo";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { cubaanKod, kehadiran, kodTetingkap, sesiHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { demoHadir } from "./index";
import { semaiTemplatHadir } from "./ujian/fixture";
import { kiraanHadir, ringkasanHadir } from "./ujian/ringkasan";

const MS_SEHARI = 86_400_000;
const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const SEKARANG = SEMAI + 2 * MS_SEHARI;
const MASA_HAD = 120_000;

let db: Db;
let templat: TemplatDisemai;
let benih = 100;

beforeAll(async () => {
  db = await dbUjianHadir();
  templat = await semaiTemplatHadir(db, SEMAI);
}, MASA_HAD);

const klon = () => klonUji(db, templat, demoHadir, { sekarang: SEKARANG, benih: benih++ });

/** The ids of the non-manual kehadiran of an organisation. */
async function idBiasa(organisasiId: string): Promise<string[]> {
  const baris = await db.select().from(kehadiran).where(eq(kehadiran.organisasi_id, organisasiId));
  return baris.filter((k) => !k.manual).map((k) => k.id);
}

/** A manual kehadiran in the first sesi of the organisation, by a new member who marks themself (any marker will do). */
async function tambahManual(organisasiId: string, nama: string): Promise<string> {
  const [sesi] = await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, organisasiId)).limit(1);
  await buatPenggunaDanAhli(db, organisasiId, nama, "pengguna");
  const id = `manual-${nama}`;
  await db.insert(kehadiran).values({
    id,
    organisasi_id: organisasiId,
    sesi_id: sesi?.id ?? "",
    pengguna_id: nama,
    status: "hadir",
    pada: sesi?.mula ?? 0,
    dijangka: false,
    manual: true,
    ditanda_oleh: nama,
  });
  return id;
}

describe("trigger kehadiran_padam_manual_sahaja with the demo exemption", { timeout: MASA_HAD }, () => {
  it("still refuses to delete a non-manual kehadiran of the template", async () => {
    const [id] = await idBiasa(templat.organisasiId);
    expect(id).toBeDefined();
    const sebelum = await ringkasanHadir(db, templat.organisasiId);

    await expect(db.delete(kehadiran).where(eq(kehadiran.id, id ?? ""))).rejects.toThrow();

    expect(await ringkasanHadir(db, templat.organisasiId)).toBe(sebelum);
  });

  it("still refuses it in a normal organisation, but allows the undo of a manual mark there", async () => {
    const hasil = await klon();
    await db.delete(skema.demoOrganisasi).where(eq(skema.demoOrganisasi.organisasi_id, hasil.organisasiId));
    const manual = await tambahManual(hasil.organisasiId, "uji-manual-biasa");
    const [id] = await idBiasa(hasil.organisasiId);
    expect(id).toBeDefined();

    await expect(db.delete(kehadiran).where(eq(kehadiran.id, id ?? ""))).rejects.toThrow();
    expect((await idBiasa(hasil.organisasiId)).includes(id ?? "")).toBe(true);

    await db.delete(kehadiran).where(eq(kehadiran.id, manual));
    expect((await db.select().from(kehadiran).where(eq(kehadiran.id, manual))).length).toBe(0);
  });

  it("allows it in a demo tenant, and the same row is protected again when the marker is gone", async () => {
    const hasil = await klon();
    const [id, kedua] = await idBiasa(hasil.organisasiId);
    expect(kedua).toBeDefined();

    await db.delete(kehadiran).where(eq(kehadiran.id, id ?? ""));
    expect(
      (
        await db
          .select()
          .from(kehadiran)
          .where(eq(kehadiran.id, id ?? ""))
      ).length,
    ).toBe(0);

    await db.delete(skema.demoOrganisasi).where(eq(skema.demoOrganisasi.organisasi_id, hasil.organisasiId));
    await expect(db.delete(kehadiran).where(eq(kehadiran.id, kedua ?? ""))).rejects.toThrow();
  });

  it("does not let a demo tenant open the door for another organisation", async () => {
    await klon(); // a live demo tenant exists
    const [id] = await idBiasa(templat.organisasiId);
    await expect(db.delete(kehadiran).where(eq(kehadiran.id, id ?? ""))).rejects.toThrow();
  });

  it("never allows an UPDATE, not even in a demo tenant", async () => {
    const hasil = await klon();
    const [id] = await idBiasa(hasil.organisasiId);
    await expect(
      db
        .update(kehadiran)
        .set({ pada: 1 })
        .where(eq(kehadiran.id, id ?? "")),
    ).rejects.toThrow();
  });
});

describe("padam Hadir", { timeout: MASA_HAD }, () => {
  it("removes exactly the Hadir rows of the given tenant, non-manual and manual kehadiran included; the template and another clone stay byte-identical", async () => {
    const a = await klon();
    const b = await klon();
    await tambahManual(a.organisasiId, "uji-manual-padam");
    const kiraA = await kiraanHadir(db, a.organisasiId);
    expect(kiraA.kehadiran).toBeGreaterThan(0);
    const ringkasanB = await ringkasanHadir(db, b.organisasiId);
    const ringkasanAsal = await ringkasanHadir(db, templat.organisasiId);

    await db.transaction((tx) => demoHadir.padam(tx, [a.organisasiId]));

    expect(await kiraanHadir(db, a.organisasiId)).toEqual({
      sesi: 0,
      jangkaan: 0,
      kehadiran: 0,
      kod: 0,
      cubaan: 0,
      tetapan: 0,
    });
    expect(await ringkasanHadir(db, b.organisasiId)).toBe(ringkasanB);
    expect(await ringkasanHadir(db, templat.organisasiId)).toBe(ringkasanAsal);
    // Only the app rows go; the organisation is deleted by the sweep (task 8).
    expect((await db.select().from(skema.organisasi).where(eq(skema.organisasi.id, a.organisasiId))).length).toBe(1);
  });

  it("removes codes and counters of the tenant too, does nothing for an empty list, and can remove several tenants at once", async () => {
    const a = await klon();
    const b = await klon();
    const [sesi] = await db.select().from(sesiHadir).where(eq(sesiHadir.organisasi_id, a.organisasiId)).limit(1);
    const [ahliA] = await db.select().from(skema.ahli).where(eq(skema.ahli.organisasi_id, a.organisasiId)).limit(1);
    await db.insert(kodTetingkap).values({
      sesi_id: sesi?.id ?? "",
      tetingkap: 0,
      organisasi_id: a.organisasiId,
      bermula_pada: sesi?.mula ?? 0,
      kod: "246810",
      dicipta_pada: sesi?.mula ?? 0,
    });
    await db.insert(cubaanKod).values({
      sesi_id: sesi?.id ?? "",
      pengguna_id: ahliA?.pengguna_id ?? "",
      organisasi_id: a.organisasiId,
      bil: 1,
      kunci_hingga: null,
      dikemas_kini_pada: sesi?.mula ?? 0,
    });
    expect(await kiraanHadir(db, a.organisasiId)).toMatchObject({ kod: 1, cubaan: 1 });
    const sebelum = await ringkasanHadir(db, templat.organisasiId);

    await db.transaction((tx) => demoHadir.padam(tx, []));
    expect((await kiraanHadir(db, a.organisasiId)).sesi).toBeGreaterThan(0);

    await db.transaction((tx) => demoHadir.padam(tx, [a.organisasiId, b.organisasiId]));
    for (const org of [a.organisasiId, b.organisasiId]) {
      expect(await kiraanHadir(db, org)).toEqual({ sesi: 0, jangkaan: 0, kehadiran: 0, kod: 0, cubaan: 0, tetapan: 0 });
    }
    expect(await ringkasanHadir(db, templat.organisasiId)).toBe(sebelum);
  });
});

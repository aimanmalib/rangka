// Sweep of demo tenants (demo task 8: bersihLuput, bersihSemua). Validates demo R4 and R8; D10 audit contents.
// The template of app "a1" is the real teras seed of one organisation; app "a2" has a plain template organisation and
// "a3" has no template row at all. App parts are fakes that record what `padam` was given.

import { eq, inArray } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/sambung";
import {
  ahli,
  akaun,
  audit,
  demoHad,
  demoOrganisasi,
  demoPengguna,
  demoTemplat,
  organisasi,
  pengguna,
  sesi,
} from "../db/skema";
import { buatOrganisasi, dbUjian } from "../db/ujian";
import { bersihLuput, bersihSemua } from "./bersih";
import { bahagianUji, buatTenanUji, semaiTemplatTeras, type TemplatDisemai, tebukTeras } from "./ujian";

const MS_JAM = 3_600_000;
const SEMAI = Date.UTC(2030, 0, 7, 6, 0, 0);
const SEKARANG = SEMAI + 24 * MS_JAM;
const MASA_HAD = 120_000;

let db: Db;
let templat: TemplatDisemai;
let benih = 1;
const bahagianA1 = bahagianUji("a1");
const bahagianA2 = bahagianUji("a2");
const bahagianA3 = bahagianUji("a3");

beforeAll(async () => {
  db = await dbUjian();
  templat = await semaiTemplatTeras(db, { aplikasi: "a1", slug: "sk-cempaka-biru", sekarang: SEMAI });
  await buatOrganisasi(db, "templat-a2", "templat-a2");
  await db.insert(demoTemplat).values({ aplikasi: "a2", organisasi_id: "templat-a2", disemai_pada: SEMAI });
}, MASA_HAD);

afterEach(async () => {
  await bersihSemua(db, { bahagian: [bahagianA1, bahagianA2, bahagianA3], sekarang: SEKARANG });
});

const tenan = (bahagian: typeof bahagianA1, tamat: number) =>
  buatTenanUji(db, { templat, bahagian, sekarang: SEMAI, tamat, benih: benih++ });

const ada = async (id: string): Promise<boolean> =>
  (await db.select().from(organisasi).where(eq(organisasi.id, id))).length > 0;

async function auditTamat(orgId: string) {
  return (await db.select().from(audit).where(eq(audit.organisasi_id, orgId))).filter(
    (a) => a.tindakan === "demo.tamat",
  );
}

describe("bersihLuput", { timeout: MASA_HAD }, () => {
  it("removes an expired tenant with its users, sessions, accounts and memberships, and keeps the live one", async () => {
    const lama = await tenan(bahagianA1, SEKARANG - 1);
    const hidup = await tenan(bahagianA1, SEKARANG + 1);
    const penggunaLama = [...lama.pengguna.values()].flat();
    expect(penggunaLama.length).toBeGreaterThan(0);

    const hasil = await bersihLuput(db, { bahagian: bahagianA1, sekarang: SEKARANG });

    expect(hasil).toEqual({ bil: 1 });
    expect(await ada(lama.organisasiId)).toBe(false);
    expect(await ada(hidup.organisasiId)).toBe(true);
    expect(await db.select().from(pengguna).where(inArray(pengguna.id, penggunaLama))).toHaveLength(0);
    expect(await db.select().from(sesi).where(inArray(sesi.userId, penggunaLama))).toHaveLength(0);
    expect(await db.select().from(akaun).where(inArray(akaun.userId, penggunaLama))).toHaveLength(0);
    expect(await db.select().from(ahli).where(eq(ahli.organisasi_id, lama.organisasiId))).toHaveLength(0);
    expect(await db.select().from(demoPengguna).where(eq(demoPengguna.organisasi_id, lama.organisasiId))).toHaveLength(
      0,
    );
    const penggunaHidup = [...hidup.pengguna.values()].flat();
    expect(await db.select().from(sesi).where(inArray(sesi.userId, penggunaHidup))).toHaveLength(penggunaHidup.length);
  });

  it("deletes an expired tenant of a non-default template of the app, and not a live one", async () => {
    const bahagian = { ...bahagianA1, templat: ["a1-lain"] };
    const lama = await buatTenanUji(db, {
      templat,
      bahagian,
      sekarang: SEMAI,
      tamat: SEKARANG - 1,
      benih: benih++,
      kunciTemplat: "a1-lain",
    });
    const hidup = await buatTenanUji(db, {
      templat,
      bahagian,
      sekarang: SEMAI,
      tamat: SEKARANG + 1,
      benih: benih++,
      kunciTemplat: "a1-lain",
    });
    const asal = await tenan(bahagianA1, SEKARANG - 1);
    const penggunaLama = [...lama.pengguna.values()].flat();
    const penanda = await db.select().from(demoOrganisasi).where(eq(demoOrganisasi.organisasi_id, lama.organisasiId));
    expect(penanda[0]).toMatchObject({ aplikasi: "a1", templat: "a1-lain" });

    const hasil = await bersihLuput(db, { bahagian, sekarang: SEKARANG });

    expect(hasil).toEqual({ bil: 2 });
    expect(await ada(lama.organisasiId)).toBe(false);
    expect(await ada(asal.organisasiId)).toBe(false);
    expect(await ada(hidup.organisasiId)).toBe(true);
    expect(await db.select().from(pengguna).where(inArray(pengguna.id, penggunaLama))).toHaveLength(0);
    expect(await db.select().from(sesi).where(inArray(sesi.userId, penggunaLama))).toHaveLength(0);
    // The audit goes under the default template row of the app.
    expect((await auditTamat(templat.organisasiId)).at(-1)?.butiran).toEqual({
      aplikasi: "a1",
      bil: 2,
      sebab: "luput",
    });
  });

  it("bersihSemua removes tenants of every owned template and counts them per template key; NULL counts as the default", async () => {
    const bahagian = { ...bahagianA1, templat: ["a1-lain"] };
    await buatTenanUji(db, {
      templat,
      bahagian,
      sekarang: SEMAI,
      tamat: SEKARANG + MS_JAM,
      benih: benih++,
      kunciTemplat: "a1-lain",
    });
    const lama = await tenan(bahagianA1, SEKARANG + MS_JAM);
    await db.update(demoOrganisasi).set({ templat: null }).where(eq(demoOrganisasi.organisasi_id, lama.organisasiId));

    const hasil = await bersihSemua(db, { bahagian: [bahagian], sekarang: SEKARANG });

    expect(hasil).toEqual({ bil: 2, ikutAplikasi: { a1: 2 }, ikutTemplat: { "a1-lain": 1, a1: 1 }, tertinggal: 0 });
    expect(await db.select().from(demoOrganisasi)).toHaveLength(0);
  });

  it("treats the expiry instant itself as expired and one millisecond later as live", async () => {
    const tepat = await tenan(bahagianA1, SEKARANG);
    const kemudian = await tenan(bahagianA1, SEKARANG + 1);
    await bersihLuput(db, { bahagian: bahagianA1, sekarang: SEKARANG });
    expect(await ada(tepat.organisasiId)).toBe(false);
    expect(await ada(kemudian.organisasiId)).toBe(true);
  });

  it("leaves the tenants of another app alone, and hands `padam` the ids while the marker still exists", async () => {
    const panggilan: string[][] = [];
    const markerAda: boolean[] = [];
    const bahagian = bahagianUji("a1", panggilan, async (tx, ids) => {
      for (const id of ids) {
        markerAda.push(
          (await tx.select().from(demoOrganisasi).where(eq(demoOrganisasi.organisasi_id, id))).length === 1,
        );
      }
    });
    const luput = await tenan(bahagianA1, SEKARANG - 5);
    const lain = await tenan(bahagianA2, SEKARANG - 5);

    await bersihLuput(db, { bahagian, sekarang: SEKARANG });

    expect(markerAda).toEqual([true]);
    expect(await ada(luput.organisasiId)).toBe(false);
    expect(await ada(lain.organisasiId)).toBe(true);
  });

  it("writes one demo.tamat entry under the template of the app, holding only aplikasi, bil and sebab (D10)", async () => {
    const a = await tenan(bahagianA1, SEKARANG - 2);
    const b = await tenan(bahagianA1, SEKARANG - 1);
    const sebelum = (await auditTamat(templat.organisasiId)).length;

    await bersihLuput(db, { bahagian: bahagianA1, sekarang: SEKARANG });

    const baru = (await auditTamat(templat.organisasiId)).slice(sebelum);
    expect(baru).toHaveLength(1);
    expect(baru[0]?.aktor_id).toBeNull();
    expect(baru[0]?.sasaran).toBe("demo:a1");
    expect(baru[0]?.butiran).toEqual({ aplikasi: "a1", bil: 2, sebab: "luput" });
    expect(JSON.stringify(baru[0])).not.toContain(a.slug);
    expect(JSON.stringify(baru[0])).not.toContain(b.slug);
    expect(JSON.stringify(baru[0])).not.toContain(a.organisasiId);
  });

  it("writes no audit entry and calls no `padam` when nothing has expired", async () => {
    const panggilan: string[][] = [];
    await tenan(bahagianA1, SEKARANG + 1);
    const sebelum = (await db.select().from(audit)).length;
    const hasil = await bersihLuput(db, { bahagian: bahagianUji("a1", panggilan), sekarang: SEKARANG });
    expect(hasil.bil).toBe(0);
    expect(panggilan).toEqual([]);
    expect((await db.select().from(audit)).length).toBe(sebelum);
  });

  it("still sweeps an app that has no template row, and writes no audit for it", async () => {
    const luput = await tenan(bahagianA3, SEKARANG - 1);
    const sebelum = (await db.select().from(audit)).filter((a) => a.tindakan === "demo.tamat").length;
    expect(await bersihLuput(db, { bahagian: bahagianA3, sekarang: SEKARANG })).toEqual({ bil: 1 });
    expect(await ada(luput.organisasiId)).toBe(false);
    expect((await db.select().from(audit)).filter((a) => a.tindakan === "demo.tamat")).toHaveLength(sebelum);
  });

  it("is atomic: when `padam` throws nothing is deleted", async () => {
    const luput = await tenan(bahagianA1, SEKARANG - 1);
    const rosak = bahagianUji("a1", [], async () => {
      throw new Error("padam gagal");
    });
    const sebelum = await tebukTeras(db);
    await expect(bersihLuput(db, { bahagian: rosak, sekarang: SEKARANG })).rejects.toThrow("padam gagal");
    expect(await tebukTeras(db)).toEqual(sebelum);
    expect(await ada(luput.organisasiId)).toBe(true);
  });

  it("never selects by slug: a normal organisation with a demo-looking slug is untouched", async () => {
    await buatOrganisasi(db, "bukan-demo", "uji-abcdefghijklmnop");
    await tenan(bahagianA1, SEKARANG - 1);
    await bersihLuput(db, { bahagian: bahagianA1, sekarang: SEKARANG });
    await bersihSemua(db, { bahagian: [bahagianA1], sekarang: SEKARANG });
    expect(await ada("bukan-demo")).toBe(true);
    await db.delete(organisasi).where(eq(organisasi.id, "bukan-demo"));
  });
});

describe("bersihSemua", { timeout: MASA_HAD }, () => {
  it("removes every demo tenant of the registered apps (live or expired) and every rate-limit counter, and keeps the templates", async () => {
    const a = await tenan(bahagianA1, SEKARANG + 10 * MS_JAM);
    const b = await tenan(bahagianA2, SEKARANG - 1);
    await db.insert(demoHad).values([
      { kunci: "k1", tetingkap: 1, bil: 3 },
      { kunci: "k2", tetingkap: 2, bil: 1 },
    ]);

    const hasil = await bersihSemua(db, { bahagian: [bahagianA1, bahagianA2], sekarang: SEKARANG });

    expect(hasil).toEqual({ bil: 2, ikutAplikasi: { a1: 1, a2: 1 }, ikutTemplat: { a1: 1, a2: 1 }, tertinggal: 0 });
    expect(await ada(a.organisasiId)).toBe(false);
    expect(await ada(b.organisasiId)).toBe(false);
    expect(await db.select().from(demoHad)).toHaveLength(0);
    expect(await db.select().from(demoOrganisasi)).toHaveLength(0);
    expect(await ada(templat.organisasiId)).toBe(true);
    expect(await db.select().from(demoTemplat)).toHaveLength(2);
  });

  it("leaves a demo tenant of an unregistered app alone and counts it in `tertinggal`", async () => {
    const orfan = await tenan(bahagianA3, SEKARANG - 1);
    const panggilan: string[][] = [];
    const hasil = await bersihSemua(db, { bahagian: [bahagianUji("a1", panggilan)], sekarang: SEKARANG });
    expect(hasil).toEqual({ bil: 0, ikutAplikasi: { a1: 0 }, ikutTemplat: {}, tertinggal: 1 });
    expect(panggilan).toEqual([]);
    expect(await ada(orfan.organisasiId)).toBe(true);
  });

  it("audits the reset with sebab setSemula, only for an app that lost tenants", async () => {
    await tenan(bahagianA1, SEKARANG + MS_JAM);
    const sebelum2 = (await auditTamat("templat-a2")).length;
    const sebelum1 = (await auditTamat(templat.organisasiId)).length;
    await bersihSemua(db, { bahagian: [bahagianA1, bahagianA2], sekarang: SEKARANG });
    const baru = (await auditTamat(templat.organisasiId)).slice(sebelum1);
    expect(baru.map((a) => a.butiran)).toEqual([{ aplikasi: "a1", bil: 1, sebab: "setSemula" }]);
    expect(await auditTamat("templat-a2")).toHaveLength(sebelum2);
  });
});

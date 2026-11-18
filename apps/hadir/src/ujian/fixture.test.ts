import { skema } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { jangkaan, sesiHadir, tetapanHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { tetapanHadirLalai } from "../tetapan/skema";
import {
  type DuaOrganisasi,
  masukkanSesi,
  sediakanDuaOrganisasi,
  tetapanHadirContoh,
  tulisTetapanHadirMentah,
} from "./fixture";
import { arbMula, arbSetelan } from "./penjana";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;

describe("sediakanDuaOrganisasi", () => {
  let db: Db;
  let o: DuaOrganisasi;

  beforeEach(async () => {
    db = await dbUjianHadir();
    o = await sediakanDuaOrganisasi(db);
  });

  it("creates two organisations with different ids and slugs", async () => {
    const baris = await db.select().from(skema.organisasi);
    expect(baris.map((b) => b.id).sort()).toEqual([o.a.id, o.b.id].sort());
    expect(o.a.slug).not.toBe(o.b.slug);
  });

  it("gives each organisation a pentadbir, a staf and two pengguna, with the right roles", async () => {
    const ahli = await db.select().from(skema.ahli);
    const peranan = (org: string, id: string) =>
      ahli.find((a) => a.organisasi_id === org && a.pengguna_id === id)?.peranan;
    for (const org of [o.a, o.b]) {
      expect(peranan(org.id, org.pentadbir)).toBe("pentadbir");
      expect(peranan(org.id, org.staf)).toBe("staf");
      expect(peranan(org.id, org.pengguna[0])).toBe("pengguna");
      expect(peranan(org.id, org.pengguna[1])).toBe("pengguna");
    }
    expect(ahli).toHaveLength(8);
  });

  it("keeps every user in one organisation only, and the outsider in none", async () => {
    const ahli = await db.select().from(skema.ahli);
    expect(new Set(ahli.map((a) => a.pengguna_id)).size).toBe(ahli.length);
    expect(ahli.some((a) => a.pengguna_id === o.luar)).toBe(false);
    const pengguna = await db.select({ id: skema.pengguna.id }).from(skema.pengguna);
    expect(pengguna.map((p) => p.id)).toContain(o.luar);
  });
});

describe("tetapanHadirContoh and tulisTetapanHadirMentah", () => {
  it("returns a fresh copy of the loaded defaults with the overrides applied", () => {
    const a = tetapanHadirContoh({ grace: 0 });
    expect(a.grace).toBe(0);
    a.jenisSesi.length = 0;
    expect(tetapanHadirLalai.jenisSesi.length).toBeGreaterThan(0);
    expect(tetapanHadirContoh().jenisSesi).toEqual(tetapanHadirLalai.jenisSesi);
  });

  it("writes a raw row and replaces it on a second write", async () => {
    const db = await dbUjianHadir();
    const o = await sediakanDuaOrganisasi(db);
    await tulisTetapanHadirMentah(db, o.a.id, { panjangKod: "bukan nombor" });
    await tulisTetapanHadirMentah(db, o.a.id, { grace: 0 });
    const baris = await db.select().from(tetapanHadir).where(eq(tetapanHadir.organisasi_id, o.a.id));
    expect(baris).toHaveLength(1);
    expect(baris[0]?.data).toEqual({ grace: 0 });
  });
});

describe("masukkanSesi", () => {
  let db: Db;
  let o: DuaOrganisasi;
  const mula = Date.UTC(2030, 5, 3, 1, 0, 0);

  beforeEach(async () => {
    db = await dbUjianHadir();
    o = await sediakanDuaOrganisasi(db);
  });

  it("inserts an open sesi with its expected list and the settings copied onto the row", async () => {
    const setelan = tetapanHadirContoh({
      panjangKod: 5,
      saatPutaran: 20,
      grace: 0,
      hadSalah: 2,
      saatKunci: 90,
      lewatMinit: 3,
    });
    const baris = await masukkanSesi(db, {
      id: "sesi-x",
      organisasiId: o.a.id,
      pembukaId: o.a.staf,
      mula,
      setelan,
      jangkaan: o.a.pengguna,
    });
    expect(baris).toMatchObject({
      status: "dibuka",
      tamat: null,
      mula,
      jenis: setelan.jenisSesi[0]?.kunci,
      panjang_minit: setelan.panjangSesiMinit,
      panjang_kod: 5,
      saat_putaran: 20,
      grace: 0,
      had_salah: 2,
      saat_kunci: 90,
      lewat_minit: 3,
    });
    const senarai = await db.select().from(jangkaan).where(eq(jangkaan.sesi_id, "sesi-x"));
    expect(senarai.map((s) => s.pengguna_id).sort()).toEqual([...o.a.pengguna].sort());
    expect(senarai.every((s) => s.organisasi_id === o.a.id)).toBe(true);
  });

  it("accepts an empty expected list and a closed sesi, and honours the type and length it is given", async () => {
    const setelan = tetapanHadirContoh();
    const kunci = setelan.jenisSesi.at(-1)?.kunci;
    const baris = await masukkanSesi(db, {
      id: "sesi-y",
      organisasiId: o.b.id,
      pembukaId: o.b.pentadbir,
      mula,
      jenis: kunci,
      panjangMinit: 7,
      tamat: mula + 60_000,
    });
    expect(baris).toMatchObject({ status: "ditutup", tamat: mula + 60_000, jenis: kunci, panjang_minit: 7 });
    expect(await db.select().from(jangkaan)).toHaveLength(0);
  });

  it("refuses an expected-list user for a sesi of another organisation (composite key)", async () => {
    await masukkanSesi(db, { id: "sesi-a", organisasiId: o.a.id, pembukaId: o.a.staf, mula });
    await expect(
      db.insert(jangkaan).values({ sesi_id: "sesi-a", pengguna_id: o.b.staf, organisasi_id: o.b.id }),
    ).rejects.toThrow();
    expect(await db.select().from(sesiHadir)).toHaveLength(1);
  });

  it("fits the CHECK constraints for any valid generated settings", async () => {
    await fc.assert(
      fc.asyncProperty(arbSetelan, arbMula, async (setelan, tMula) => {
        const peranDb = await dbUjianHadir();
        const dua = await sediakanDuaOrganisasi(peranDb);
        const baris = await masukkanSesi(peranDb, {
          id: "sesi-p",
          organisasiId: dua.a.id,
          pembukaId: dua.a.staf,
          mula: tMula,
          setelan,
          jangkaan: [dua.a.pengguna[0]],
        });
        expect(baris.panjang_kod).toBe(setelan.panjangKod);
        expect(baris.lewat_minit).toBe(setelan.lewatMinit);
      }),
      { numRuns: 20 },
    );
  });
});

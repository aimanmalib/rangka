import type { Peranan } from "@rangka/teras";
import { RalatAkses, skema } from "@rangka/teras/pelayan";
import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { hadTetapanHadir, tetapanHadirLalai } from "../tetapan/skema";
import {
  auditTindakan,
  bacaBaris,
  bilSesi,
  enamNilai,
  HAD_PANJANG,
  HAD_TAJUK,
  idJangkaan,
  PANJANG,
  paramBuka,
  simpanTetapan,
  T,
  tetapanBerlainan,
} from "../ujian/bantuSesi";
import { type DuaOrganisasi, sediakanDuaOrganisasi, tetapanHadirContoh } from "../ujian/fixture";
import { bukaSesi } from "./sesi";
import { bacaSesi } from "./sesiBaca";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
});

const tiadaTulisan = async () => {
  expect(await bilSesi(db)).toBe(0);
  expect(await auditTindakan(db, d.a.id, "sesi.buka")).toHaveLength(0);
};

describe("bukaSesi: expected list", () => {
  it("builds the list from the chosen roles and stores one row per person", async () => {
    const hasil = await bukaSesi(db, paramBuka(d.a, { jangkaan: { peranan: ["pengguna"] } }));
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.sesi).toMatchObject({
      organisasi_id: d.a.id,
      pembuka_id: d.a.staf,
      mula: T,
      status: "dibuka",
      tamat: null,
    });
    expect(await idJangkaan(db, hasil.sesi.id)).toEqual([...d.a.pengguna].sort());
  });

  it("takes several roles together and ignores members of another organisation", async () => {
    const hasil = await bukaSesi(db, paramBuka(d.a, { jangkaan: { peranan: ["staf", "pentadbir"] } }));
    if (!hasil.ok) throw new Error(hasil.ralat);
    expect(await idJangkaan(db, hasil.sesi.id)).toEqual([d.a.pentadbir, d.a.staf].sort());
  });

  it("uses the peranJangkaan setting when no roles are given", async () => {
    await simpanTetapan(db, d.a, tetapanHadirContoh({ peranJangkaan: ["staf"] }));
    const hasil = await bukaSesi(db, paramBuka(d.a, { jangkaan: {} }));
    if (!hasil.ok) throw new Error(hasil.ralat);
    expect(await idJangkaan(db, hasil.sesi.id)).toEqual([d.a.staf]);
  });

  it("builds the list from a chosen subset, unique and sorted", async () => {
    const [p1, p2] = d.a.pengguna;
    const hasil = await bukaSesi(db, paramBuka(d.a, { jangkaan: { pengguna: [p2, d.a.staf, p2, p1] } }));
    if (!hasil.ok) throw new Error(hasil.ralat);
    expect(await idJangkaan(db, hasil.sesi.id)).toEqual([d.a.staf, p1, p2].sort());
  });

  it("refuses an unknown id and lists it, writing nothing", async () => {
    const hasil = await bukaSesi(db, paramBuka(d.a, { jangkaan: { pengguna: [d.a.staf, "tidak-wujud"] } }));
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.sesi.jangkaan", param: { tidakDikenali: "tidak-wujud" } });
    await tiadaTulisan();
  });

  it("refuses a member of another organisation and a user who is nobody's member", async () => {
    const hasil = await bukaSesi(db, paramBuka(d.a, { jangkaan: { pengguna: [d.b.staf, d.luar] } }));
    expect(hasil).toEqual({
      ok: false,
      ralat: "ralat.hadir.sesi.jangkaan",
      param: { tidakDikenali: [d.b.staf, d.luar].sort().join(", ") },
    });
    await tiadaTulisan();
  });

  it("refuses a role name that does not exist", async () => {
    const hasil = await bukaSesi(db, paramBuka(d.a, { jangkaan: { peranan: ["raja" as Peranan] } }));
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.sesi.jangkaan", param: { tidakDikenali: "raja" } });
    await tiadaTulisan();
  });

  it("accepts an empty result: a role nobody holds, and an empty subset", async () => {
    await db.delete(skema.ahli).where(and(eq(skema.ahli.organisasi_id, d.a.id), eq(skema.ahli.peranan, "pengguna")));
    const peranan = await bukaSesi(db, paramBuka(d.a, { id: "kosong-1", jangkaan: { peranan: ["pengguna"] } }));
    const pilihan = await bukaSesi(db, paramBuka(d.a, { id: "kosong-2", jangkaan: { pengguna: [] } }));
    expect(peranan.ok && pilihan.ok).toBe(true);
    expect(await idJangkaan(db, "kosong-1")).toEqual([]);
    expect(await idJangkaan(db, "kosong-2")).toEqual([]);
  });
});

describe("bukaSesi: validation", () => {
  it("trims the title and refuses an empty one", async () => {
    const baik = await bukaSesi(db, paramBuka(d.a, { id: "s1", tajuk: "  Kelas  " }));
    expect(baik.ok && baik.sesi.tajuk).toBe("Kelas");
    for (const tajuk of ["", "   ", "\n\t"]) {
      const hasil = await bukaSesi(db, paramBuka(d.a, { tajuk }));
      expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.sesi.tajuk", param: { had: HAD_TAJUK } });
    }
    expect(await bilSesi(db)).toBe(1);
  });

  it("allows exactly the title limit and refuses one more, counting characters not UTF-16 units", async () => {
    const huruf = String.fromCodePoint(0x1d54f);
    expect((await bukaSesi(db, paramBuka(d.a, { tajuk: "x".repeat(HAD_TAJUK) }))).ok).toBe(true);
    expect((await bukaSesi(db, paramBuka(d.a, { tajuk: huruf.repeat(HAD_TAJUK) }))).ok).toBe(true);
    const lebih = await bukaSesi(db, paramBuka(d.a, { tajuk: "x".repeat(HAD_TAJUK + 1) }));
    expect(lebih).toEqual({ ok: false, ralat: "ralat.hadir.sesi.tajuk", param: { had: HAD_TAJUK } });
    expect(await bilSesi(db)).toBe(2);
  });

  it("refuses a type that is not in the settings, also when it is not a string", async () => {
    const tiada = `${tetapanHadirLalai.jenisSesi.map((j) => j.kunci).join("")}-tiada`;
    for (const jenis of [tiada, "", 7 as unknown as string]) {
      expect(await bukaSesi(db, paramBuka(d.a, { jenis }))).toEqual({ ok: false, ralat: "ralat.hadir.sesi.jenis" });
    }
    await tiadaTulisan();
  });

  it("reads the types from the organisation's own settings", async () => {
    await simpanTetapan(
      db,
      d.a,
      tetapanHadirContoh({ jenisSesi: [{ kunci: "baharu", label: { ms: "Baharu", en: "New" } }] }),
    );
    expect((await bukaSesi(db, paramBuka(d.a, { jenis: "baharu" }))).ok).toBe(true);
    expect((await bukaSesi(db, paramBuka(d.a, { jenis: tetapanHadirLalai.jenisSesi[0]?.kunci ?? "" }))).ok).toBe(false);
  });

  it("allows the bounds of the length and refuses one outside them", async () => {
    const { min, maks } = HAD_PANJANG;
    for (const panjangMinit of [min, maks]) {
      const hasil = await bukaSesi(db, paramBuka(d.a, { panjangMinit }));
      expect(hasil.ok && hasil.sesi.panjang_minit).toBe(panjangMinit);
    }
    const bilSebelum = await bilSesi(db);
    for (const panjangMinit of [min - 1, maks + 1, 0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      const hasil = await bukaSesi(db, paramBuka(d.a, { panjangMinit }));
      expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.sesi.panjang", param: { min, maks } });
    }
    expect(await bilSesi(db)).toBe(bilSebelum);
  });

  it("never allows a length below 1, even with bounds that say 0", async () => {
    const hasil = await bukaSesi(db, paramBuka(d.a, { panjangMinit: 0, hadPanjangSesi: { min: 0, maks: 10 } }));
    expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.sesi.panjang", param: { min: 1, maks: 10 } });
  });

  it("takes the length bounds from the config when none are passed", async () => {
    const { min, maks } = hadTetapanHadir.panjangSesiMinit;
    const ganti = { hadPanjangSesi: undefined };
    expect((await bukaSesi(db, paramBuka(d.a, { ...ganti, panjangMinit: maks }))).ok).toBe(true);
    expect((await bukaSesi(db, paramBuka(d.a, { ...ganti, panjangMinit: Math.max(min, 1) }))).ok).toBe(true);
    const lebih = await bukaSesi(db, paramBuka(d.a, { ...ganti, panjangMinit: maks + 1 }));
    expect(lebih).toMatchObject({ ok: false, ralat: "ralat.hadir.sesi.panjang" });
  });

  it("defaults the length to the panjangSesiMinit setting", async () => {
    const tetapan = tetapanBerlainan(tetapanHadirContoh());
    await simpanTetapan(db, d.a, tetapan);
    const hasil = await bukaSesi(db, paramBuka(d.a, { panjangMinit: undefined }));
    expect(hasil.ok && hasil.sesi.panjang_minit).toBe(tetapan.panjangSesiMinit);
  });
});

describe("bukaSesi: snapshot, audit, access", () => {
  it("copies the six settings and keeps them when the settings change later", async () => {
    const s1 = tetapanBerlainan(tetapanHadirContoh());
    await simpanTetapan(db, d.a, s1);
    const sesi = await bukaSesi(db, paramBuka(d.a, { jangkaan: { peranan: ["pengguna"] } }));
    if (!sesi.ok) throw new Error(sesi.ralat);
    expect(enamNilai(sesi.sesi)).toEqual(enamNilai(s1));

    const s2 = tetapanBerlainan(s1);
    for (const k of Object.keys(enamNilai(s1)) as (keyof ReturnType<typeof enamNilai>)[]) {
      expect(enamNilai(s2)[k]).not.toBe(enamNilai(s1)[k]);
    }
    await simpanTetapan(db, d.a, s2);
    expect(await bacaBaris(db, sesi.sesi.id)).toEqual(sesi.sesi);
    expect(await idJangkaan(db, sesi.sesi.id)).toEqual([...d.a.pengguna].sort());

    const baru = await bukaSesi(db, paramBuka(d.a));
    expect(baru.ok && enamNilai(baru.sesi)).toEqual(enamNilai(s2));
  });

  it("keeps the expected list when a role changes, a member leaves or someone joins", async () => {
    const [p1, p2] = d.a.pengguna;
    const sesi = await bukaSesi(db, paramBuka(d.a, { jangkaan: { peranan: ["pengguna"] } }));
    if (!sesi.ok) throw new Error(sesi.ralat);
    const asal = await idJangkaan(db, sesi.sesi.id);

    await db.update(skema.ahli).set({ peranan: "staf" }).where(eq(skema.ahli.pengguna_id, p1));
    await db.delete(skema.ahli).where(eq(skema.ahli.pengguna_id, p2));
    await db.insert(skema.pengguna).values({
      id: "pendatang",
      name: "Pendatang",
      email: "pendatang@contoh.test",
      emailVerified: false,
      createdAt: new Date(T),
      updatedAt: new Date(T),
    });
    await db.insert(skema.ahli).values({ organisasi_id: d.a.id, pengguna_id: "pendatang", peranan: "pengguna" });

    expect(await idJangkaan(db, sesi.sesi.id)).toEqual(asal);
    const baca = await bacaSesi(db, { organisasiId: d.a.id, aktorId: d.a.staf, sesiId: sesi.sesi.id, sekarang: T });
    expect(baca.ok && baca.jangkaan).toEqual(asal);
  });

  it("refuses a non-member actor with RalatAkses and writes nothing", async () => {
    for (const aktorId of [d.luar, d.b.pentadbir]) {
      await expect(bukaSesi(db, paramBuka(d.a, { aktorId }))).rejects.toBeInstanceOf(RalatAkses);
    }
    await tiadaTulisan();
  });

  it("writes one audit entry with the actor and the sesi as target, and no kod", async () => {
    const sesi = await bukaSesi(db, paramBuka(d.a, { jangkaan: { peranan: ["pengguna"] } }));
    if (!sesi.ok) throw new Error(sesi.ralat);
    const rekod = await auditTindakan(db, d.a.id, "sesi.buka");
    expect(rekod).toHaveLength(1);
    expect(rekod[0]).toMatchObject({ aktor_id: d.a.staf, sasaran: `sesi:${sesi.sesi.id}` });
    expect(rekod[0]?.butiran).toMatchObject({ panjangMinit: PANJANG, mod: "peranan", bilJangkaan: 2 });
    expect(Object.keys(rekod[0]?.butiran ?? {})).not.toContain("kod");
    expect(await auditTindakan(db, d.b.id, "sesi.buka")).toHaveLength(0);
  });

  it("uses the given id, or makes a fresh one each time, and mula is sekarang whatever it is", async () => {
    const tetap = await bukaSesi(db, paramBuka(d.a, { id: "id-tetap", sekarang: 12_345 }));
    expect(tetap.ok && tetap.sesi).toMatchObject({ id: "id-tetap", mula: 12_345 });
    const satu = await bukaSesi(db, paramBuka(d.a));
    const dua = await bukaSesi(db, paramBuka(d.a));
    expect(satu.ok && dua.ok && satu.sesi.id !== dua.sesi.id).toBe(true);
  });

  it("writes nothing when the insert fails (a taken id), audit included", async () => {
    await bukaSesi(db, paramBuka(d.a, { id: "sama" }));
    await expect(bukaSesi(db, paramBuka(d.a, { id: "sama", jangkaan: { pengguna: [d.a.staf] } }))).rejects.toThrow();
    expect(await bilSesi(db)).toBe(1);
    expect(await idJangkaan(db, "sama")).toEqual([]);
    expect(await auditTindakan(db, d.a.id, "sesi.buka")).toHaveLength(1);
  });
});

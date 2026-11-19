import { RalatAkses } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { kehadiran } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { bukaOk, masukKehadiran } from "../ujian/bantuSesi";
import { type DuaOrganisasi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { senaraiAhli } from "./ahli";
import { kiraanHadirSesi } from "./kiraanSenarai";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
});

describe("senaraiAhli", () => {
  it("lists the members of this organisation only, with id, name and role and nothing else", async () => {
    const baris = await senaraiAhli(db, { organisasiId: d.a.id, aktorId: d.a.staf });
    const jangka = [d.a.pentadbir, d.a.staf, ...d.a.pengguna].sort();
    expect(baris.map((b) => b.id).sort()).toEqual(jangka);
    expect(baris.find((b) => b.id === d.a.staf)?.peranan).toBe("staf");
    for (const b of baris) expect(Object.keys(b).sort()).toEqual(["id", "nama", "peranan"]);
    expect(baris.some((b) => b.id === d.luar || d.b.pengguna.includes(b.id))).toBe(false);
  });

  it("is sorted by name", async () => {
    const baris = await senaraiAhli(db, { organisasiId: d.a.id, aktorId: d.a.pentadbir });
    const nama = baris.map((b) => b.nama);
    expect(nama).toEqual([...nama].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)));
  });

  it("refuses a user who is not a member of that organisation", async () => {
    await expect(senaraiAhli(db, { organisasiId: d.a.id, aktorId: d.luar })).rejects.toBeInstanceOf(RalatAkses);
    await expect(senaraiAhli(db, { organisasiId: d.a.id, aktorId: d.b.staf })).rejects.toBeInstanceOf(RalatAkses);
  });
});

describe("kiraanHadirSesi", () => {
  it("counts expected people marked and extras apart, per sesi", async () => {
    const [p1, p2] = d.a.pengguna;
    const s1 = await bukaOk(db, d.a, { id: "s1", jangkaan: { pengguna: [p1] } });
    const s2 = await bukaOk(db, d.a, { id: "s2", jangkaan: { pengguna: [p1, p2] } });
    const s3 = await bukaOk(db, d.a, { id: "s3", jangkaan: { pengguna: [] } });
    await masukKehadiran(db, s1, p1);
    await db.insert(kehadiran).values({
      id: "keh-extra",
      organisasi_id: d.a.id,
      sesi_id: s1.id,
      pengguna_id: p2,
      status: "lewat",
      pada: s1.mula,
      dijangka: false,
      manual: false,
      ditanda_oleh: null,
    });
    await masukKehadiran(db, s2, p1);
    await masukKehadiran(db, s2, p2);

    const peta = await kiraanHadirSesi(db, { organisasiId: d.a.id, aktorId: d.a.staf, sesiIds: [s1.id, s2.id, s3.id] });
    expect(peta.get(s1.id)).toEqual({ x: 1, tambahan: 1 });
    expect(peta.get(s2.id)).toEqual({ x: 2, tambahan: 0 });
    expect(peta.has(s3.id)).toBe(false);
  });

  it("does not read the rows of another organisation, even for a foreign sesi id", async () => {
    const sb = await bukaOk(db, d.b, { id: "milik-b", jangkaan: { pengguna: [d.b.pengguna[0]] } });
    await masukKehadiran(db, sb, d.b.pengguna[0]);
    const peta = await kiraanHadirSesi(db, { organisasiId: d.a.id, aktorId: d.a.staf, sesiIds: [sb.id] });
    expect(peta.size).toBe(0);
  });

  it("returns an empty map for no ids and refuses a non-member", async () => {
    expect((await kiraanHadirSesi(db, { organisasiId: d.a.id, aktorId: d.a.staf, sesiIds: [] })).size).toBe(0);
    await expect(kiraanHadirSesi(db, { organisasiId: d.a.id, aktorId: d.luar, sesiIds: ["x"] })).rejects.toBeInstanceOf(
      RalatAkses,
    );
  });
});

// What the check-in page reads (R7, R14): one answer for an unknown, another organisation's and a closed sesi, the form for
// an open sesi (also one not started yet), the person's own first check-in only, and nothing for a non-member.
// Limits come from the fixtures; no default of `konfig.json` is asserted.

import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import {
  acakTetap,
  barisKehadiran,
  bilCubaan,
  daftar,
  KOD_ACAK,
  kodTersimpan,
  PANJANG_KOD,
  PANJANG_SESI,
  sesiDaftar,
  setelanDaftar,
} from "../ujian/bantuDaftar";
import { MINIT, T } from "../ujian/bantuSesi";
import { type DuaOrganisasi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { muatDaftar } from "./daftarMuat";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

const TIDAK_TERSEDIA = { jenis: "tidakTersedia" } as const;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
});

const muat = (sesiId: string, aktorId: string, sekarang: number, organisasiId = d.a.id) =>
  muatDaftar(db, { organisasiId, aktorId, sesiId, sekarang });

describe("muatDaftar", () => {
  it("an open sesi: the title, type, kod length from the row, and no check-in yet", async () => {
    await sesiDaftar(db, d.a, { id: "s1" });
    const r = await muat("s1", d.a.pengguna[0], T + 1000);
    expect(r).toEqual({
      jenis: "sedia",
      sesi: { id: "s1", tajuk: "Sesi s1", jenis: expect.any(String), mula: T, panjangKod: PANJANG_KOD },
      sudahPada: null,
    });
  });

  it("unknown, another organisation's and closed sesi (manual or by length) give the SAME answer", async () => {
    await sesiDaftar(db, d.a, { id: "tutup", tamat: T + MINIT });
    await sesiDaftar(db, d.a, { id: "luput" });
    await sesiDaftar(db, d.b, { id: "sb" });
    const lewat = T + (PANJANG_SESI + 1) * MINIT;
    const jawapan = [
      await muat("tiada-sesi", d.a.pengguna[0], T + 1000),
      await muat("sb", d.a.pengguna[0], T + 1000),
      await muat("tutup", d.a.pengguna[0], T + 2 * MINIT),
      await muat("luput", d.a.pengguna[0], lewat),
    ];
    for (const j of jawapan) expect(j).toEqual(TIDAK_TERSEDIA);
    expect(new Set(jawapan.map((j) => JSON.stringify(j))).size).toBe(1);
  });

  it("an open sesi that has not started yet still shows the form", async () => {
    await sesiDaftar(db, d.a, { id: "s1" });
    const r = await muat("s1", d.a.pengguna[0], T - MINIT);
    expect(r.jenis).toBe("sedia");
  });

  it("a person who is already marked gets the ORIGINAL instant; another person does not see it", async () => {
    await sesiDaftar(db, d.a, { id: "s1" });
    const masa = T + 1000;
    const dulu = await daftar(db, d.a, { aktorId: d.a.pengguna[0], kod: KOD_ACAK, sekarang: masa, acak: acakTetap });
    expect(dulu).toMatchObject({ ok: true, sudahHadir: false });

    const sendiri = await muat("s1", d.a.pengguna[0], masa + 5 * 1000);
    expect(sendiri).toMatchObject({ jenis: "sedia", sudahPada: masa });
    const lain = await muat("s1", d.a.pengguna[1], masa + 5 * 1000);
    expect(lain).toMatchObject({ jenis: "sedia", sudahPada: null });
  });

  it("a non-member gets 'not available' and no data, even for a sesi that exists", async () => {
    await sesiDaftar(db, d.a, { id: "s1" });
    await sesiDaftar(db, d.b, { id: "sb" });
    expect(await muat("s1", d.luar, T + 1000)).toEqual(TIDAK_TERSEDIA);
    // A member of B asking as organisation A.
    expect(await muat("s1", d.b.pengguna[0], T + 1000)).toEqual(TIDAK_TERSEDIA);
    // A member of A asking for B's sesi inside A.
    expect(await muat("sb", d.a.pengguna[0], T + 1000)).toEqual(TIDAK_TERSEDIA);
  });

  it("reading never creates a kod, a counter or a check-in", async () => {
    await sesiDaftar(db, d.a, { id: "s1", setelan: setelanDaftar() });
    await muat("s1", d.a.pengguna[0], T + 1000);
    expect(await kodTersimpan(db, "s1")).toEqual([]);
    expect(await bilCubaan(db, "s1")).toBe(0);
    expect(await barisKehadiran(db, "s1")).toEqual([]);
  });
});

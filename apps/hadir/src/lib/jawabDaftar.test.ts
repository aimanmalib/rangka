// The check-in action (R7, R8, R14): the server decides who and when, the answer is a small state that never holds the
// kod, a non-member gets nothing, and a failure is a state, not a raw error. Runs `jawabDaftar` on the test database;
// the "use server" file is a one-line shell around it. Limits come from the fixtures.

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import { bacaTetapan, senaraiAudit } from "@rangka/teras/pelayan";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import {
  barisKehadiran,
  bilCubaan,
  HAD_SALAH,
  KOD_ACAK,
  KOD_SALAH,
  SAAT_KUNCI,
  sesiDaftar,
  taruhKod,
} from "../ujian/bantuDaftar";
import { MINIT, T } from "../ujian/bantuSesi";
import { type DuaOrganisasi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { type BahanDaftar, jawabDaftar } from "./jawabDaftar";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;
const SEKARANG = T + 1000;
/** More audit rows than any test here writes. */
const HAD_AUDIT = 1000;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
  const sesi = await sesiDaftar(db, d.a, { id: "s1" });
  await taruhKod(db, sesi, 0, KOD_ACAK);
});

afterEach(() => vi.restoreAllMocks());

async function ahli(orgId: string, slug: string, penggunaId: string): Promise<KonteksOrg> {
  return {
    jenis: "ok",
    pengguna: { id: penggunaId, name: "Contoh", email: "contoh@contoh.invalid" },
    organisasi: { id: orgId, slug, nama: "Organisasi Contoh" },
    peranan: "pengguna",
    tetapan: await bacaTetapan(db, orgId),
  };
}

const bahan = (konteks: () => Promise<KonteksOrg>, sekarang = SEKARANG): BahanDaftar => ({
  muatKonteks: konteks,
  dapatDb: async () => db,
  sekarang: () => sekarang,
});

const sebagai = (penggunaId: string, sekarang = SEKARANG) => bahan(() => ahli(d.a.id, d.a.slug, penggunaId), sekarang);

describe("jawabDaftar", () => {
  it("the right kod: berjaya with the time as text, one row, and the state holds no kod", async () => {
    const r = await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "en", "s1", KOD_ACAK);
    expect(r).toMatchObject({ jenis: "berjaya", status: "hadir" });
    expect(typeof (r as { pada: string }).pada).toBe("string");
    expect((r as { pada: string }).pada).not.toBe("");
    expect(JSON.stringify(r)).not.toContain(KOD_ACAK);
    expect(await barisKehadiran(db, "s1")).toHaveLength(1);
  });

  it("a check-in after the late threshold is berjaya with status lewat", async () => {
    const sesi = await sesiDaftar(db, d.a, { id: "s2", mula: T });
    const lewat = T + 6 * MINIT; // the fixture's threshold is 5 minutes
    await taruhKod(db, sesi, Math.floor((lewat - T) / (sesi.saat_putaran * 1000)), KOD_ACAK);
    const r = await jawabDaftar(sebagai(d.a.pengguna[0], lewat), d.a.slug, "ms", "s2", KOD_ACAK);
    expect(r).toMatchObject({ jenis: "berjaya", status: "lewat" });
  });

  it("a second submit is sudahHadir with the SAME time text, still one row", async () => {
    const satu = await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "ms", "s1", KOD_ACAK);
    const dua = await jawabDaftar(sebagai(d.a.pengguna[0], SEKARANG + 5000), d.a.slug, "ms", "s1", KOD_SALAH);
    expect(dua.jenis).toBe("sudahHadir");
    expect((dua as { pada: string }).pada).toBe((satu as { pada: string }).pada);
    expect(await barisKehadiran(db, "s1")).toHaveLength(1);
  });

  it("the time text follows the page language and the organisation zone", async () => {
    const en = await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "en", "s1", KOD_ACAK);
    const ms = await jawabDaftar(sebagai(d.a.pengguna[1]), d.a.slug, "ms", "s1", KOD_ACAK);
    const zon = (await bacaTetapan(db, d.a.id)).zonMasa;
    const jangka = (l: string) =>
      new Intl.DateTimeFormat(l, { dateStyle: "medium", timeStyle: "medium", timeZone: zon }).format(SEKARANG);
    expect((en as { pada: string }).pada).toBe(jangka("en"));
    expect((ms as { pada: string }).pada).toBe(jangka("ms"));
  });

  it("a wrong kod: kodSalah, nothing created, the typed value is not in the state", async () => {
    const r = await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "ms", "s1", KOD_SALAH);
    expect(r).toEqual({ jenis: "kodSalah" });
    expect(JSON.stringify(r)).not.toContain(KOD_SALAH);
    expect(await barisKehadiran(db, "s1")).toEqual([]);
    expect(await bilCubaan(db, "s1")).toBe(1);
  });

  it("wrong kods up to the limit lock the person with seconds, and a right kod is then refused", async () => {
    let terakhir = await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "ms", "s1", KOD_SALAH);
    for (let i = 1; i < HAD_SALAH; i++) {
      expect(terakhir).toEqual({ jenis: "kodSalah" });
      terakhir = await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "ms", "s1", KOD_SALAH);
    }
    // The attempt that reaches the limit is answered kodSalah; the next ones are refused with the seconds left.
    const kunci = await jawabDaftar(sebagai(d.a.pengguna[0], SEKARANG + 1000), d.a.slug, "ms", "s1", KOD_ACAK);
    expect(kunci).toMatchObject({ jenis: "terkunci" });
    expect((kunci as { saat: number }).saat).toBeGreaterThan(0);
    expect((kunci as { saat: number }).saat).toBeLessThanOrEqual(SAAT_KUNCI);
    expect(await barisKehadiran(db, "s1")).toEqual([]);
    // Another person is not affected.
    const lain = await jawabDaftar(sebagai(d.a.pengguna[1]), d.a.slug, "ms", "s1", KOD_ACAK);
    expect(lain.jenis).toBe("berjaya");
  });

  it("a closed sesi answers ditutup; unknown and another organisation's sesi answer tidakTersedia, identically", async () => {
    await sesiDaftar(db, d.a, { id: "tutup", tamat: T + MINIT });
    await sesiDaftar(db, d.b, { id: "sb" });
    expect(await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "ms", "tutup", KOD_ACAK)).toEqual({
      jenis: "ditutup",
    });
    const tiada = await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "ms", "tiada-sesi", KOD_ACAK);
    const lain = await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "ms", "sb", KOD_ACAK);
    expect(tiada).toEqual({ jenis: "tidakTersedia" });
    expect(lain).toEqual(tiada);
    expect(await barisKehadiran(db, "sb")).toEqual([]);
  });

  it("a sesi not started yet answers belumMula and counts nothing", async () => {
    const r = await jawabDaftar(sebagai(d.a.pengguna[0], T - MINIT), d.a.slug, "ms", "s1", KOD_ACAK);
    expect(r).toEqual({ jenis: "belumMula" });
    expect(await bilCubaan(db, "s1")).toBe(0);
  });

  it("not signed in, unknown organisation, non-member: tidakTersedia, no row, no counter, no audit", async () => {
    const sebelum = (await senaraiAudit(db, d.a.id, HAD_AUDIT)).length;
    const kes: KonteksOrg[] = [
      { jenis: "belum-masuk" },
      { jenis: "tiada-org" },
      { jenis: "tiada-akses", pengguna: { id: d.luar, name: "Luar", email: "luar@contoh.invalid" } },
    ];
    for (const k of kes) {
      expect(
        await jawabDaftar(
          bahan(async () => k),
          d.a.slug,
          "ms",
          "s1",
          KOD_ACAK,
        ),
      ).toEqual({ jenis: "tidakTersedia" });
    }
    // The context says organisation A but the person belongs to B: the service refuses with RalatAkses.
    const silang = await ahli(d.a.id, d.a.slug, d.b.pengguna[0]);
    expect(
      await jawabDaftar(
        bahan(async () => silang),
        d.a.slug,
        "ms",
        "s1",
        KOD_ACAK,
      ),
    ).toEqual({
      jenis: "tidakTersedia",
    });
    expect(await barisKehadiran(db, "s1")).toEqual([]);
    expect(await bilCubaan(db, "s1")).toBe(0);
    expect((await senaraiAudit(db, d.a.id, HAD_AUDIT)).length).toBe(sebelum);
  });

  it("bad arguments and a non-string kod never throw and never create a check-in", async () => {
    const b = sebagai(d.a.pengguna[0]);
    expect(await jawabDaftar(b, 42, "ms", "s1", KOD_ACAK)).toEqual({ jenis: "tidakTersedia" });
    expect(await jawabDaftar(b, "Slug Tidak Sah!", "ms", "s1", KOD_ACAK)).toEqual({ jenis: "tidakTersedia" });
    expect(await jawabDaftar(b, d.a.slug, "ms", "", KOD_ACAK)).toEqual({ jenis: "tidakTersedia" });
    expect(await jawabDaftar(b, d.a.slug, "ms", { $ne: 1 }, KOD_ACAK)).toEqual({ jenis: "tidakTersedia" });
    expect(await jawabDaftar(b, d.a.slug, 7, "s1", { kod: KOD_ACAK })).toEqual({ jenis: "kodSalah" });
    expect(await jawabDaftar(b, d.a.slug, "xx", "s1", `${KOD_ACAK}${KOD_ACAK}`)).toEqual({ jenis: "kodSalah" });
    expect(await barisKehadiran(db, "s1")).toEqual([]);
  });

  it("a busy database is sibuk; any other failure is gagalUmum and the log has the error name only", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const sibuk = await jawabDaftar(
      {
        ...sebagai(d.a.pengguna[0]),
        dapatDb: async () => Promise.reject(new Error("SQLITE_BUSY: database is locked")),
      },
      d.a.slug,
      "ms",
      "s1",
      KOD_ACAK,
    );
    expect(sibuk).toEqual({ jenis: "sibuk" });
    const rosak = await jawabDaftar(
      { ...sebagai(d.a.pengguna[0]), dapatDb: async () => Promise.reject(new Error(`gagal params: ${KOD_ACAK}`)) },
      d.a.slug,
      "ms",
      "s1",
      KOD_ACAK,
    );
    expect(rosak).toEqual({ jenis: "gagalUmum" });
    expect(JSON.stringify(log.mock.calls)).not.toContain(KOD_ACAK);
  });

  it("no audit row of a check-in or a lockout contains the kod", async () => {
    await jawabDaftar(sebagai(d.a.pengguna[1]), d.a.slug, "ms", "s1", KOD_ACAK);
    for (let i = 0; i < HAD_SALAH; i++) await jawabDaftar(sebagai(d.a.pengguna[0]), d.a.slug, "ms", "s1", KOD_SALAH);
    const audit = JSON.stringify(await senaraiAudit(db, d.a.id, HAD_AUDIT));
    expect(audit).not.toContain(KOD_ACAK);
    expect(audit).not.toContain(KOD_SALAH);
  });
});

// The projector endpoint (R6, R9, R14): status codes, the no-store header on every answer, no sesi data for strangers,
// and no kod in an error body or a log. Runs `jawabDenyut` against the test database; the route file is a thin shell.

import type { KonteksOrg } from "@rangka/aplikasi/pelayan";
import { bacaTetapan } from "@rangka/teras/pelayan";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { bilKod, KOD_UJIAN, masukKod, T } from "../ujian/bantuSesi";
import {
  buatPenggunaDanAhli,
  type DuaOrganisasi,
  masukkanSesi,
  sediakanDuaOrganisasi,
  tetapanHadirContoh,
} from "../ujian/fixture";
import { type BahanDenyut, jawabDenyut } from "./jawabDenyut";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

const PANJANG_KOD = 5;
const setelan = tetapanHadirContoh({ panjangKod: PANJANG_KOD });

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
  await masukkanSesi(db, { id: "s1", organisasiId: d.a.id, pembukaId: d.a.staf, mula: T, setelan });
  await masukkanSesi(db, { id: "sb", organisasiId: d.b.id, pembukaId: d.b.staf, mula: T, setelan });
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

const bahan = (konteks: () => Promise<KonteksOrg>, sekarang = T + 1000): BahanDenyut => ({
  muatKonteks: konteks,
  dapatDb: async () => db,
  sekarang: () => sekarang,
});

const sebagaiAhliA = () => bahan(() => ahli(d.a.id, d.a.slug, d.a.pengguna[0]));
const sebagaiPentadbirA = () => bahan(() => ahli(d.a.id, d.a.slug, d.a.pentadbir));

describe("jawabDenyut", () => {
  it("a pengguna is refused: 403, no-store, no kod created and none in the body", async () => {
    const r = await jawabDenyut(sebagaiAhliA(), d.a.slug, "s1");
    expect(r.status).toBe(403);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const teks = await r.text();
    expect(JSON.parse(teks)).toEqual({ ralat: "tiadaAkses" });
    expect(teks).not.toContain('"kod"');
    expect(await bilKod(db, "s1")).toBe(0);
  });

  it("a staf who did not open the sesi is refused: 403 with no kod in the body, and no kod is created", async () => {
    await buatPenggunaDanAhli(db, d.a.id, "staf-lain", "staf");
    const r = await jawabDenyut(
      bahan(() => ahli(d.a.id, d.a.slug, "staf-lain")),
      d.a.slug,
      "s1",
    );
    expect(r.status).toBe(403);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const teks = await r.text();
    expect(JSON.parse(teks)).toEqual({ ralat: "tiadaAkses" });
    expect(teks).not.toContain('"kod"');
    expect(await bilKod(db, "s1")).toBe(0);
  });

  it("the staf who opened the sesi gets 200 with a kod, and a pentadbir gets 200 for any sesi", async () => {
    for (const aktor of [d.a.staf, d.a.pentadbir]) {
      const r = await jawabDenyut(
        bahan(() => ahli(d.a.id, d.a.slug, aktor)),
        d.a.slug,
        "s1",
      );
      expect(r.status).toBe(200);
      const j = (await r.json()) as { keadaan: string; kod: string };
      expect(j.keadaan).toBe("dibuka");
      expect(j.kod).toMatch(new RegExp(`^[0-9]{${PANJANG_KOD}}$`));
    }
  });

  it("a member gets the open payload with a kod of the sesi's length, no-store", async () => {
    const r = await jawabDenyut(sebagaiPentadbirA(), d.a.slug, "s1");
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(r.headers.get("Content-Type")).toMatch(/application\/json/);
    const j = (await r.json()) as { keadaan: string; kod: string; bakiMs: number; kiraan: { x: number; y: number } };
    expect(j.keadaan).toBe("dibuka");
    expect(j.kod).toMatch(new RegExp(`^[0-9]{${PANJANG_KOD}}$`));
    expect(j.bakiMs).toBeGreaterThan(0);
    expect(j.kiraan.x).toBe(0);
  });

  it("not signed in: 401, no-store, nothing about any sesi", async () => {
    const r = await jawabDenyut(
      bahan(async () => ({ jenis: "belum-masuk" })),
      d.a.slug,
      "s1",
    );
    expect(r.status).toBe(401);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(await r.json()).toEqual({ ralat: "belumMasuk" });
    expect(await bilKod(db, "s1")).toBe(0);
  });

  it("signed in but not a member: 403, no-store, no kod created and none returned", async () => {
    const r = await jawabDenyut(
      bahan(async () => ({
        jenis: "tiada-akses",
        pengguna: { id: d.luar, name: "Luar", email: "luar@contoh.invalid" },
      })),
      d.a.slug,
      "s1",
    );
    expect(r.status).toBe(403);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(await r.json()).toEqual({ ralat: "tiadaAkses" });
    expect(await bilKod(db, "s1")).toBe(0);
  });

  it("a member of B reading the sesi of A as A's service sees RalatAkses as 403", async () => {
    // The context says organisation A, but the actor belongs to B: the service refuses before anything is read.
    const konteks = await ahli(d.a.id, d.a.slug, d.b.pengguna[0]);
    const r = await jawabDenyut(
      bahan(async () => konteks),
      d.a.slug,
      "s1",
    );
    expect(r.status).toBe(403);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(await bilKod(db, "s1")).toBe(0);
  });

  it("unknown organisation, unknown sesi and another organisation's sesi: 404 with the same body", async () => {
    const tiadaOrg = await jawabDenyut(
      bahan(async () => ({ jenis: "tiada-org" })),
      "tiada-org-ini",
      "s1",
    );
    const tiadaSesi = await jawabDenyut(sebagaiPentadbirA(), d.a.slug, "tiada-sesi");
    const sesiLain = await jawabDenyut(sebagaiPentadbirA(), d.a.slug, "sb");
    const badan = await Promise.all([tiadaOrg, tiadaSesi, sesiLain].map((r) => r.text()));
    for (const r of [tiadaOrg, tiadaSesi, sesiLain]) {
      expect(r.status).toBe(404);
      expect(r.headers.get("Cache-Control")).toBe("no-store");
    }
    expect(new Set(badan).size).toBe(1);
    expect(await bilKod(db, "sb")).toBe(0);
  });

  it("a closed sesi answers 200 with the final count and no kod field, even if a stale code row exists", async () => {
    const tutup = await masukkanSesi(db, {
      id: "s2",
      organisasiId: d.a.id,
      pembukaId: d.a.staf,
      mula: T - 3_600_000,
      setelan,
      tamat: T - 1000,
    });
    await masukKod(db, tutup);
    const r = await jawabDenyut(sebagaiPentadbirA(), d.a.slug, "s2");
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const teks = await r.text();
    expect(JSON.parse(teks)).toMatchObject({ keadaan: "ditutup", sebab: "manual" });
    expect(teks).not.toContain('"kod"');
    expect(teks).not.toContain(KOD_UJIAN);
  });

  it("an unexpected error gives a generic 500 without the kod, and the log holds only the error name", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await jawabDenyut(
      bahan(async () => {
        throw new Error(`insert into kod_tetingkap values ('${KOD_UJIAN}')`);
      }),
      d.a.slug,
      "s1",
    );
    expect(r.status).toBe(500);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const teks = await r.text();
    expect(JSON.parse(teks)).toEqual({ ralat: "gagal" });
    expect(teks).not.toContain(KOD_UJIAN);
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain(KOD_UJIAN);
  });

  it("the sesi time of the answer is the server clock given by the caller", async () => {
    const mula = await jawabDenyut(
      bahan(() => ahli(d.a.id, d.a.slug, d.a.pentadbir), T),
      d.a.slug,
      "s1",
    );
    const kemudian = await jawabDenyut(
      bahan(() => ahli(d.a.id, d.a.slug, d.a.pentadbir), T + 5000),
      d.a.slug,
      "s1",
    );
    const a = (await mula.json()) as { bakiMs: number };
    const b = (await kemudian.json()) as { bakiMs: number };
    expect(a.bakiMs - b.bakiMs).toBe(5000);
  });
});

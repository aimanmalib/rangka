import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { RalatAkses } from "../akses";
import type { Db } from "../db/sambung";
import { tetapan } from "../db/skema";
import { dbUjian } from "../db/ujian";
import { buatAhli, buatOrg, ID_LUAR, ID_ORG, ID_PENGGUNA, ID_PENTADBIR, ID_STAF, tetapanSah } from "../ujian/fixture";
import { bacaTetapan, simpanTetapan } from "./servis";

// ---------------------------------------------------------------------------
// bacaTetapan
// ---------------------------------------------------------------------------

describe("bacaTetapan", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db);
  });

  it("tanpa rekod → mengembalikan defaults (semak bentuk sahaja)", async () => {
    const hasil = await bacaTetapan(db, ID_ORG);
    expect(typeof hasil.nama).toBe("string");
    expect(hasil.nama.length).toBeGreaterThan(0);
    expect(hasil.warna).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it("rekod tersimpan — kembalikan nilai yang disimpan", async () => {
    await db.insert(tetapan).values({
      organisasi_id: ID_ORG,
      data: tetapanSah as unknown as Record<string, unknown>,
      dikemas_kini_pada: new Date(),
    });
    const hasil = await bacaTetapan(db, ID_ORG);
    expect(hasil.nama).toBe("Bengkel Jaya Motor");
    expect(hasil.warna).toBe("#2B4C3F");
  });

  it("medan rosak dalam rekod → jatuh balik kepada lalai, medan sah terpelihara", async () => {
    await db.insert(tetapan).values({
      organisasi_id: ID_ORG,
      data: { ...tetapanSah, warna: "ROSAK" } as unknown as Record<string, unknown>,
      dikemas_kini_pada: new Date(),
    });
    const hasil = await bacaTetapan(db, ID_ORG);
    expect(hasil.warna).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(hasil.nama).toBe("Bengkel Jaya Motor");
  });
});

// ---------------------------------------------------------------------------
// simpanTetapan — kebenaran (authorisation)
// ---------------------------------------------------------------------------

describe("simpanTetapan — kebenaran", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db);
    await buatAhli(db, ID_PENTADBIR, "pentadbir");
    await buatAhli(db, ID_STAF, "staf");
    await buatAhli(db, ID_PENGGUNA, "pengguna");
  });

  it("pentadbir berjaya menyimpan", async () => {
    const hasil = await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: tetapanSah,
    });
    expect(hasil.ok).toBe(true);
  });

  it("staf → RalatAkses, tiada rekod tersimpan", async () => {
    await expect(
      simpanTetapan(db, { organisasiId: ID_ORG, aktorId: ID_STAF, data: tetapanSah }),
    ).rejects.toBeInstanceOf(RalatAkses);

    const rekod = await db.select().from(tetapan).where(eq(tetapan.organisasi_id, ID_ORG)).limit(1);
    expect(rekod).toHaveLength(0);
  });

  it("pengguna biasa → RalatAkses", async () => {
    await expect(
      simpanTetapan(db, { organisasiId: ID_ORG, aktorId: ID_PENGGUNA, data: tetapanSah }),
    ).rejects.toBeInstanceOf(RalatAkses);
  });

  it("bukan ahli → RalatAkses", async () => {
    await expect(
      simpanTetapan(db, { organisasiId: ID_ORG, aktorId: ID_LUAR, data: tetapanSah }),
    ).rejects.toBeInstanceOf(RalatAkses);
  });
});

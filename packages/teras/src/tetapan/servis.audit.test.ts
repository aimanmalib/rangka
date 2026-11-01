import { beforeEach, describe, expect, it } from "vitest";
import { senaraiAudit } from "../audit";
import type { Db } from "../db/sambung";
import { tetapan } from "../db/skema";
import { dbUjian } from "../db/ujian";
import { buatAhli, buatOrg, ID_ORG, ID_PENTADBIR, tetapanSah } from "../ujian/fixture";
import { bacaTetapan, simpanTetapan } from "./servis";

// ---------------------------------------------------------------------------
// simpanTetapan — data tidak sah
// ---------------------------------------------------------------------------

describe("simpanTetapan — data tidak sah", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db);
    await buatAhli(db, ID_PENTADBIR, "pentadbir");
  });

  it("data tidak sah → ok:false dengan kunci ralat.tetapan.*", async () => {
    const hasil = await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: { ...tetapanSah, warna: "MERAH", nama: "" },
    });

    expect(hasil.ok).toBe(false);
    if (!hasil.ok) {
      expect(hasil.ralat.length).toBeGreaterThan(0);
      expect(hasil.ralat.every((r) => r.kunci.startsWith("ralat.tetapan."))).toBe(true);
    }
  });

  it("data tidak sah → tiada audit disimpan", async () => {
    await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: { ...tetapanSah, warna: "MERAH", nama: "" },
    });
    const senarai = await senaraiAudit(db, ID_ORG, 10);
    expect(senarai).toHaveLength(0);
  });

  it("data tidak sah → tiada rekod tetapan tersimpan", async () => {
    await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: { ...tetapanSah, zonMasa: "Bukan/Zon" },
    });
    const rekod = await db.select().from(tetapan).limit(1);
    expect(rekod).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// simpanTetapan — simpan berjaya + audit
// ---------------------------------------------------------------------------

describe("simpanTetapan — simpan + audit", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db);
    await buatAhli(db, ID_PENTADBIR, "pentadbir");
  });

  it("simpan berjaya → satu rekod audit dengan kunci yang diubah", async () => {
    const hasil = await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: tetapanSah,
    });

    expect(hasil.ok).toBe(true);

    const senarai = await senaraiAudit(db, ID_ORG, 10);
    expect(senarai).toHaveLength(1);
    expect(senarai[0]?.tindakan).toBe("tetapan.simpan");
    expect(senarai[0]?.sasaran).toBe("tetapan");
    expect(senarai[0]?.aktor_id).toBe(ID_PENTADBIR);

    const butiran = senarai[0]?.butiran as { kunciDiubah: string[] } | null;
    expect(butiran?.kunciDiubah).toBeInstanceOf(Array);
    expect(butiran?.kunciDiubah.length).toBeGreaterThan(0);
  });

  it("simpan kali kedua — audit hanya kunci berubah", async () => {
    await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: tetapanSah,
    });
    await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: { ...tetapanSah, nama: "Bengkel Seri Maju" },
    });

    const senarai = await senaraiAudit(db, ID_ORG, 10);
    expect(senarai).toHaveLength(2);
    const butiran = senarai[0]?.butiran as { kunciDiubah: string[] } | null;
    expect(butiran?.kunciDiubah).toContain("nama");
    expect(butiran?.kunciDiubah).not.toContain("warna");
  });

  it("simpan sama dua kali — senaraiAudit tetap 1", async () => {
    await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: tetapanSah,
    });
    await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: tetapanSah,
    });

    const senarai = await senaraiAudit(db, ID_ORG, 10);
    expect(senarai).toHaveLength(1);
  });

  it("simpan berjaya → rekod terkini dapat dibaca semula", async () => {
    await simpanTetapan(db, {
      organisasiId: ID_ORG,
      aktorId: ID_PENTADBIR,
      data: tetapanSah,
    });
    const baca = await bacaTetapan(db, ID_ORG);
    expect(baca.nama).toBe("Bengkel Jaya Motor");
    expect(baca.warna).toBe("#2B4C3F");
  });
});

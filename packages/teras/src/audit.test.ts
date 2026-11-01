import { beforeEach, describe, expect, it } from "vitest";
import { catatAudit, senaraiAudit } from "./audit";
import type { Db } from "./db/sambung";
import { dbUjian } from "./db/ujian";
import { buatOrg } from "./ujian/fixture";

// ---------------------------------------------------------------------------
// Fixtures (fictional) — local org IDs for audit tests
// ---------------------------------------------------------------------------

const ID_ORG = "org-hadir-cempaka-01";
const ID_ORG_LAIN = "org-hadir-maju-02";
const ID_AKTOR = "usr-pentadbir-01";

// ---------------------------------------------------------------------------
// catatAudit
// ---------------------------------------------------------------------------

describe("catatAudit", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db, ID_ORG, "hadir-cempaka", "Hadir Cempaka");
  });

  it("mencipta satu rekod audit", async () => {
    await catatAudit(db, {
      organisasiId: ID_ORG,
      aktorId: ID_AKTOR,
      tindakan: "tetapan.simpan",
      sasaran: "tetapan",
    });

    const senarai = await senaraiAudit(db, ID_ORG, 10);
    expect(senarai).toHaveLength(1);
    expect(senarai[0]?.tindakan).toBe("tetapan.simpan");
    expect(senarai[0]?.sasaran).toBe("tetapan");
    expect(senarai[0]?.aktor_id).toBe(ID_AKTOR);
  });

  it("menyimpan butiran tambahan", async () => {
    await catatAudit(db, {
      organisasiId: ID_ORG,
      aktorId: ID_AKTOR,
      tindakan: "tetapan.simpan",
      sasaran: "tetapan",
      butiran: { kunciDiubah: ["nama", "warna"] },
    });

    const senarai = await senaraiAudit(db, ID_ORG, 10);
    const butiran = senarai[0]?.butiran as { kunciDiubah: string[] } | null;
    expect(butiran?.kunciDiubah).toEqual(["nama", "warna"]);
  });

  it("menerima aktorId null (tindakan sistem)", async () => {
    await catatAudit(db, {
      organisasiId: ID_ORG,
      aktorId: null,
      tindakan: "sistem.mula",
      sasaran: "aplikasi",
    });

    const senarai = await senaraiAudit(db, ID_ORG, 10);
    expect(senarai[0]?.aktor_id).toBeNull();
  });

  it("tiada butiran — butiran disimpan sebagai null", async () => {
    await catatAudit(db, {
      organisasiId: ID_ORG,
      tindakan: "ahli.jana",
      sasaran: "ahli",
    });

    const senarai = await senaraiAudit(db, ID_ORG, 10);
    expect(senarai[0]?.butiran).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// senaraiAudit — newest first & had
// ---------------------------------------------------------------------------

describe("senaraiAudit", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
    await buatOrg(db, ID_ORG, "hadir-cempaka", "Hadir Cempaka");
    await buatOrg(db, ID_ORG_LAIN, "hadir-maju", "Hadir Maju");
  });

  it("mengembalikan senarai kosong jika tiada rekod", async () => {
    const senarai = await senaraiAudit(db, ID_ORG, 10);
    expect(senarai).toHaveLength(0);
  });

  it("terbaru dahulu — newest first", async () => {
    // Insert with slight delay simulation via sequential inserts
    await catatAudit(db, {
      organisasiId: ID_ORG,
      tindakan: "pertama",
      sasaran: "ujian",
    });
    // Small artificial gap so timestamps differ
    await new Promise((r) => setTimeout(r, 5));
    await catatAudit(db, {
      organisasiId: ID_ORG,
      tindakan: "kedua",
      sasaran: "ujian",
    });
    await new Promise((r) => setTimeout(r, 5));
    await catatAudit(db, {
      organisasiId: ID_ORG,
      tindakan: "ketiga",
      sasaran: "ujian",
    });

    const senarai = await senaraiAudit(db, ID_ORG, 10);
    expect(senarai).toHaveLength(3);
    expect(senarai[0]?.tindakan).toBe("ketiga");
    expect(senarai[1]?.tindakan).toBe("kedua");
    expect(senarai[2]?.tindakan).toBe("pertama");
  });

  it("menghormati had — hanya kembalikan bilangan yang diminta", async () => {
    for (let i = 0; i < 5; i++) {
      await catatAudit(db, {
        organisasiId: ID_ORG,
        tindakan: `tindakan-${i}`,
        sasaran: "ujian",
      });
    }

    const senarai = await senaraiAudit(db, ID_ORG, 3);
    expect(senarai).toHaveLength(3);
  });

  it("memisahkan rekod mengikut organisasiId", async () => {
    await catatAudit(db, {
      organisasiId: ID_ORG,
      tindakan: "tindakan-org-1",
      sasaran: "ujian",
    });
    await catatAudit(db, {
      organisasiId: ID_ORG_LAIN,
      tindakan: "tindakan-org-2",
      sasaran: "ujian",
    });

    const senarai1 = await senaraiAudit(db, ID_ORG, 10);
    const senarai2 = await senaraiAudit(db, ID_ORG_LAIN, 10);

    expect(senarai1).toHaveLength(1);
    expect(senarai2).toHaveLength(1);
    expect(senarai1[0]?.tindakan).toBe("tindakan-org-1");
    expect(senarai2[0]?.tindakan).toBe("tindakan-org-2");
  });

  it("had = 1 hanya kembalikan satu rekod terbaru", async () => {
    await catatAudit(db, { organisasiId: ID_ORG, tindakan: "lama", sasaran: "ujian" });
    await new Promise((r) => setTimeout(r, 5));
    await catatAudit(db, { organisasiId: ID_ORG, tindakan: "baru", sasaran: "ujian" });

    const senarai = await senaraiAudit(db, ID_ORG, 1);
    expect(senarai).toHaveLength(1);
    expect(senarai[0]?.tindakan).toBe("baru");
  });
});

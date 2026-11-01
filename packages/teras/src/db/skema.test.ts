import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "./sambung";
import { ahli, audit, organisasi, pengguna, tetapan } from "./skema";
import { dbUjian } from "./ujian";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buatOrganisasi(db: Db, overrides: Partial<typeof organisasi.$inferInsert> = {}) {
  return db.insert(organisasi).values({
    id: "org-1",
    slug: "sk-cempaka",
    nama: "SK Taman Seri Cempaka",
    ...overrides,
  });
}

function buatPengguna(db: Db, overrides: Partial<typeof pengguna.$inferInsert> = {}) {
  return db.insert(pengguna).values({
    id: "pgn-1",
    name: "Ali bin Abu",
    email: "ali@rekaan.my",
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("skema DB", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjian();
  });

  it("memasukkan organisasi, pengguna, dan ahli", async () => {
    await buatOrganisasi(db);
    await buatPengguna(db);

    await db.insert(ahli).values({
      organisasi_id: "org-1",
      pengguna_id: "pgn-1",
      peranan: "pentadbir",
    });

    const rows = await db.select().from(ahli).where(eq(ahli.organisasi_id, "org-1"));

    expect(rows).toHaveLength(1);
    expect(rows[0]?.pengguna_id).toBe("pgn-1");
    expect(rows[0]?.peranan).toBe("pentadbir");
  });

  it("cascade: memadam organisasi membuang ahli dan tetapan", async () => {
    await buatOrganisasi(db);
    await buatPengguna(db);

    await db.insert(ahli).values({
      organisasi_id: "org-1",
      pengguna_id: "pgn-1",
      peranan: "staf",
    });

    await db.insert(tetapan).values({
      organisasi_id: "org-1",
      data: { tema: "lalai" },
    });

    // Delete the organisation — should cascade to ahli + tetapan
    await db.delete(organisasi).where(eq(organisasi.id, "org-1"));

    const ahliRows = await db.select().from(ahli).where(eq(ahli.organisasi_id, "org-1"));

    const tetapanRows = await db.select().from(tetapan).where(eq(tetapan.organisasi_id, "org-1"));

    expect(ahliRows).toHaveLength(0);
    expect(tetapanRows).toHaveLength(0);
  });

  it("menolak slug duplikat", async () => {
    await buatOrganisasi(db);

    await expect(buatOrganisasi(db, { id: "org-2", slug: "sk-cempaka" })).rejects.toThrow();
  });

  it("baris audit kekal selepas pengguna dipadam", async () => {
    await buatOrganisasi(db);
    await buatPengguna(db);

    await db.insert(audit).values({
      organisasi_id: "org-1",
      aktor_id: "pgn-1",
      tindakan: "log-masuk",
      sasaran: "sistem",
      pada: new Date(),
    });

    // Delete the user — audit row must survive (aktor_id has no FK)
    await db.delete(pengguna).where(eq(pengguna.id, "pgn-1"));

    const rows = await db.select().from(audit).where(eq(audit.organisasi_id, "org-1"));

    expect(rows).toHaveLength(1);
    expect(rows[0]?.aktor_id).toBe("pgn-1");
  });
});

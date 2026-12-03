// Tests of the demo tables in the teras journal (demo R1, R4): foreign-key behaviour, and the three journals
// (teras, Tempah, Hadir) side by side on one database. Instants are arbitrary numbers; only their order matters.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { describe, expect, it } from "vitest";
import type { Db } from "./sambung";
import { migrasiDb, sambungDb } from "./sambung";
import { demoHad, demoOrganisasi, demoPengguna, demoTemplat, organisasi, pengguna } from "./skema";
import { buatOrganisasi, buatPengguna, dbUjian } from "./ujian";

const folderTeras = fileURLToPath(new URL("../../drizzle", import.meta.url));
const folderTempah = fileURLToPath(new URL("../../../../apps/tempah/drizzle", import.meta.url));
const folderHadir = fileURLToPath(new URL("../../../../apps/hadir/drizzle", import.meta.url));
// Journal tables of the apps (`apps/*/src/db/sedia.ts`). Teras must not import from apps, so the names are repeated.
const jurnal = ["__drizzle_migrations", "__drizzle_migrations_tempah", "__drizzle_migrations_hadir"] as const;
const jadualDemo = ["demo_templat", "demo_organisasi", "demo_pengguna", "demo_had"];

/** The messages of a failed call and of its causes joined; empty when the call succeeded. */
async function mesejGagal(janji: PromiseLike<unknown>): Promise<string> {
  try {
    await janji;
  } catch (ralat) {
    const mesej: string[] = [];
    for (let e: unknown = ralat; e instanceof Error; e = e.cause) mesej.push(e.message);
    return mesej.join(" | ");
  }
  return "";
}

async function bilBaris(db: Db, jadual: string): Promise<number> {
  return (await db.all<{ n: number }>(sql.raw(`SELECT count(*) AS n FROM ${jadual}`)))[0]?.n ?? -1;
}

/** A demo marker for organisation `org` (arbitrary instants). */
const penanda = (org: string, aplikasi = "tempah") => ({
  organisasi_id: org,
  aplikasi,
  dicipta_pada: 1,
  tamat_pada: 10,
});

describe("demo tables: foreign keys", () => {
  it("deleting an organisation removes its demo_organisasi and demo_pengguna rows, and not the users", async () => {
    const db = await dbUjian();
    await buatOrganisasi(db, "org-a", "demo-aaaa");
    await buatOrganisasi(db, "org-b", "demo-bbbb");
    await buatPengguna(db, "u1");
    await buatPengguna(db, "u2");
    await db.insert(demoOrganisasi).values([penanda("org-a"), penanda("org-b", "hadir")]);
    await db.insert(demoPengguna).values([
      { pengguna_id: "u1", organisasi_id: "org-a", peranan: "pentadbir" },
      { pengguna_id: "u2", organisasi_id: "org-b", peranan: "staf" },
    ]);

    await db.delete(organisasi).where(eq(organisasi.id, "org-a"));

    expect((await db.select().from(demoOrganisasi)).map((r) => r.organisasi_id)).toEqual(["org-b"]);
    expect((await db.select().from(demoPengguna)).map((r) => r.pengguna_id)).toEqual(["u2"]);
    expect(await db.select({ id: pengguna.id }).from(pengguna)).toHaveLength(2);
  });

  it("deleting a user removes its demo_pengguna row only", async () => {
    const db = await dbUjian();
    await buatOrganisasi(db, "org-a", "demo-aaaa");
    await buatPengguna(db, "u1");
    await buatPengguna(db, "u2");
    await db.insert(demoOrganisasi).values(penanda("org-a"));
    await db.insert(demoPengguna).values([
      { pengguna_id: "u1", organisasi_id: "org-a", peranan: "pentadbir" },
      { pengguna_id: "u2", organisasi_id: "org-a", peranan: "staf" },
    ]);

    await db.delete(pengguna).where(eq(pengguna.id, "u1"));

    expect((await db.select().from(demoPengguna)).map((r) => r.pengguna_id)).toEqual(["u2"]);
    expect(await db.select().from(demoOrganisasi)).toHaveLength(1);
    expect(await db.select({ id: organisasi.id }).from(organisasi)).toHaveLength(1);
  });

  it("an organisation that is a demo_templat cannot be deleted", async () => {
    const db = await dbUjian();
    await buatOrganisasi(db, "org-templat", "sk-templat");
    await db.insert(demoTemplat).values({ aplikasi: "tempah", organisasi_id: "org-templat", disemai_pada: 5 });

    const mesej = await mesejGagal(db.delete(organisasi).where(eq(organisasi.id, "org-templat")));

    expect(mesej).toMatch(/FOREIGN KEY/i);
    expect(await db.select({ id: organisasi.id }).from(organisasi)).toHaveLength(1);
    expect(await db.select().from(demoTemplat)).toHaveLength(1);
  });

  it("refuses rows that point at an organisation or user that does not exist", async () => {
    const db = await dbUjian();
    await buatOrganisasi(db, "org-a", "demo-aaaa");
    const tanpaOrg = db.insert(demoOrganisasi).values(penanda("tiada"));
    expect(await mesejGagal(tanpaOrg)).toMatch(/FOREIGN KEY/i);
    const tanpaPengguna = db
      .insert(demoPengguna)
      .values({ pengguna_id: "tiada", organisasi_id: "org-a", peranan: "staf" });
    expect(await mesejGagal(tanpaPengguna)).toMatch(/FOREIGN KEY/i);
    const tanpaTemplat = db.insert(demoTemplat).values({ aplikasi: "tempah", organisasi_id: "tiada", disemai_pada: 1 });
    expect(await mesejGagal(tanpaTemplat)).toMatch(/FOREIGN KEY/i);
  });

  it("keeps one template per app, one marker per organisation and one counter per (key, window)", async () => {
    const db = await dbUjian();
    await buatOrganisasi(db, "org-a", "demo-aaaa");
    await db.insert(demoTemplat).values({ aplikasi: "tempah", organisasi_id: "org-a", disemai_pada: 1 });
    const templatLagi = db.insert(demoTemplat).values({ aplikasi: "tempah", organisasi_id: "org-a", disemai_pada: 2 });
    expect(await mesejGagal(templatLagi)).toMatch(/UNIQUE|PRIMARY KEY/i);

    await db.insert(demoOrganisasi).values(penanda("org-a"));
    expect(await mesejGagal(db.insert(demoOrganisasi).values(penanda("org-a", "hadir")))).toMatch(
      /UNIQUE|PRIMARY KEY/i,
    );

    await db.insert(demoHad).values({ kunci: "k1", tetingkap: 7, bil: 1 });
    await db.insert(demoHad).values({ kunci: "k1", tetingkap: 8, bil: 1 });
    await db.insert(demoHad).values({ kunci: "k2", tetingkap: 7, bil: 1 });
    const ulang = db.insert(demoHad).values({ kunci: "k1", tetingkap: 7, bil: 5 });
    expect(await mesejGagal(ulang)).toMatch(/UNIQUE|PRIMARY KEY/i);
    await db
      .insert(demoHad)
      .values({ kunci: "k1", tetingkap: 7, bil: 1 })
      .onConflictDoUpdate({ target: [demoHad.kunci, demoHad.tetingkap], set: { bil: sql`${demoHad.bil} + 1` } });
    const baris = await db.select().from(demoHad).where(eq(demoHad.kunci, "k1"));
    expect(baris.find((r) => r.tetingkap === 7)?.bil).toBe(2);
    expect(baris.find((r) => r.tetingkap === 8)?.bil).toBe(1);
  });

  it("indexes demo_organisasi by tamat_pada", async () => {
    const db = await dbUjian();
    const indeks = await db.all<{ name: string }>(
      sql`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'demo_organisasi'`,
    );
    expect(indeks.map((i) => i.name)).toContain("demo_organisasi_tamat_idx");
  });
});

describe("demo tables: journals", () => {
  async function migrasiSemua(db: Db): Promise<void> {
    await migrasiDb(db, folderTeras);
    await migrate(db, { migrationsFolder: folderTempah, migrationsTable: jurnal[1] });
    await migrate(db, { migrationsFolder: folderHadir, migrationsTable: jurnal[2] });
  }

  async function gambaran(db: Db) {
    const objek = await db.all<{ type: string; name: string; sql: string | null }>(
      sql`SELECT type, name, sql FROM sqlite_master ORDER BY type, name`,
    );
    const baris: Record<string, unknown[]> = {};
    for (const j of jurnal) {
      baris[j] = await db.all(sql.raw(`SELECT hash, created_at FROM ${j} ORDER BY id`));
    }
    return { objek, baris };
  }

  it("teras, Tempah and Hadir migrate side by side, and a second run of all three changes nothing", async () => {
    const db = await sambungDb(":memory:");
    await migrasiSemua(db);
    const pertama = await gambaran(db);
    for (const j of jurnal) expect(await bilBaris(db, j)).toBeGreaterThan(0);
    const nama = pertama.objek.filter((o) => o.type === "table").map((o) => o.name);
    expect(nama).toEqual(expect.arrayContaining(jadualDemo));

    await migrasiSemua(db);
    expect(await gambaran(db)).toEqual(pertama);
  });

  it("the demo tables come with the teras migrations alone, before any app migration", async () => {
    const db = await sambungDb(":memory:");
    await migrasiDb(db, folderTeras);
    const jadual = await db.all<{ name: string }>(sql`SELECT name FROM sqlite_master WHERE type = 'table'`);
    expect(jadual.map((t) => t.name)).toEqual(expect.arrayContaining(jadualDemo));
  });
});

describe("migration 0002_demo_templat", () => {
  const sql0002 = () => readFileSync(`${folderTeras}/0002_demo_templat.sql`, "utf8");

  it("is one ALTER TABLE ... ADD statement: no table rebuild, no DROP TABLE (a rebuild would cascade-delete)", () => {
    const teks = sql0002();
    expect(teks).not.toMatch(/DROP\s+TABLE/i);
    expect(teks).not.toMatch(/CREATE\s+TABLE/i);
    expect(teks).not.toMatch(/RENAME/i);
    const pernyataan = teks
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter((s) => s !== "");
    expect(pernyataan).toHaveLength(1);
    expect(pernyataan[0]).toMatch(/^ALTER TABLE `demo_organisasi` ADD `templat` text;$/);
  });

  it("stores a row written without the column as NULL, and a row with a template key as given", async () => {
    const db = await dbUjian();
    await buatOrganisasi(db, "org-a", "demo-aaaa");
    await buatOrganisasi(db, "org-b", "demo-bbbb");
    await db.insert(demoOrganisasi).values([penanda("org-a"), { ...penanda("org-b"), templat: "rumah-hantu" }]);
    const baris = await db.select().from(demoOrganisasi);
    expect(baris.find((b) => b.organisasi_id === "org-a")?.templat).toBeNull();
    expect(baris.find((b) => b.organisasi_id === "org-b")?.templat).toBe("rumah-hantu");
  });
});

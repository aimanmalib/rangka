import { fileURLToPath } from "node:url";
import { type Db, sambungDb, skema } from "@rangka/teras/pelayan";
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { jadualJurnalHadir, sediaDb } from "./sedia";
import { cubaanKod, jangkaan, kehadiran, kodTetingkap, sesiHadir } from "./skema";
import { dbUjianHadir, folderMigrasiHadirUjian } from "./ujian";

const folderTeras = fileURLToPath(new URL("../../../../packages/teras/drizzle", import.meta.url));

// A fixed base instant; only the distances between instants matter in these tests.
const asas = Date.UTC(2030, 0, 1, 8, 0, 0);
const minit = 60 * 1000;

/** Run a statement that must fail and return the message chain (driver message is on `cause`). Empty = it succeeded. */
async function semuaMesej(janji: PromiseLike<unknown>): Promise<string> {
  try {
    await janji;
  } catch (ralat) {
    const mesej: string[] = [];
    for (let e: unknown = ralat; e instanceof Error; e = e.cause) mesej.push(e.message);
    return mesej.join(" | ");
  }
  return "";
}

async function sediakanOrg(db: Db, id: string): Promise<void> {
  await db.insert(skema.organisasi).values({ id, slug: `slug-${id}`, nama: `Organisasi ${id}` });
}

async function sediakanPengguna(db: Db, id: string): Promise<void> {
  await db.insert(skema.pengguna).values({
    id,
    name: `Pengguna Rekaan ${id}`,
    email: `${id}@contoh.test`,
    emailVerified: false,
    createdAt: new Date(asas),
    updatedAt: new Date(asas),
  });
}

type NilaiSesi = typeof sesiHadir.$inferInsert;

function sesiAsas(org: string, id: string, ganti: Partial<NilaiSesi> = {}): NilaiSesi {
  return {
    id,
    organisasi_id: org,
    tajuk: "Sesi rekaan",
    jenis: "kelas",
    pembuka_id: "pgn-1",
    mula: asas,
    panjang_minit: 45,
    status: "dibuka",
    tamat: null,
    panjang_kod: 6,
    saat_putaran: 30,
    grace: 1,
    had_salah: 5,
    saat_kunci: 60,
    lewat_minit: 10,
    ...ganti,
  };
}

type NilaiKehadiran = typeof kehadiran.$inferInsert;

function kehadiranAsas(org: string, sesiId: string, ganti: Partial<NilaiKehadiran> = {}): NilaiKehadiran {
  return {
    id: `khd-${Math.random().toString(36).slice(2)}`,
    organisasi_id: org,
    sesi_id: sesiId,
    pengguna_id: "pgn-2",
    status: "hadir",
    pada: asas + minit,
    dijangka: true,
    manual: false,
    ditanda_oleh: null,
    ...ganti,
  };
}
function barisKod(ganti: Partial<typeof kodTetingkap.$inferInsert> = {}): typeof kodTetingkap.$inferInsert {
  return {
    sesi_id: "sesi-a",
    tetingkap: 0,
    organisasi_id: "org-a",
    bermula_pada: asas,
    kod: "123456",
    dicipta_pada: asas,
    ...ganti,
  };
}

function barisCubaan(ganti: Partial<typeof cubaanKod.$inferInsert> = {}): typeof cubaanKod.$inferInsert {
  return {
    sesi_id: "sesi-a",
    pengguna_id: "pgn-2",
    organisasi_id: "org-a",
    bil: 1,
    kunci_hingga: null,
    dikemas_kini_pada: asas,
    ...ganti,
  };
}

async function kiraJurnal(db: Db, jadual: string): Promise<number | undefined> {
  return (await db.all<{ n: number }>(sql.raw(`SELECT count(*) AS n FROM ${jadual}`)))[0]?.n;
}

describe("migrasi Hadir", () => {
  it("keeps the teras and Hadir journals side by side and a second run is a no-op", async () => {
    const db = await sambungDb(":memory:");
    const folder = { teras: folderTeras, hadir: folderMigrasiHadirUjian };

    await sediaDb(db, folder);
    const teras = await kiraJurnal(db, "__drizzle_migrations");
    const hadir = await kiraJurnal(db, jadualJurnalHadir);
    expect(teras).toBeGreaterThan(0);
    expect(hadir).toBeGreaterThan(0);

    await sediaDb(db, folder);
    expect(await kiraJurnal(db, "__drizzle_migrations")).toBe(teras);
    expect(await kiraJurnal(db, jadualJurnalHadir)).toBe(hadir);
  });

  it("creates the six Hadir tables and the two triggers", async () => {
    const db = await dbUjianHadir();
    const nama = await db.all<{ name: string }>(
      sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name IN
        ('sesi_hadir', 'jangkaan', 'kehadiran', 'kod_tetingkap', 'cubaan_kod', 'tetapan_hadir')`,
    );
    expect(nama).toHaveLength(6);
    const pemicu = await db.all<{ name: string }>(sql`SELECT name FROM sqlite_master WHERE type = 'trigger'`);
    expect(pemicu.length).toBeGreaterThanOrEqual(2);
  });

  it("runs with foreign keys on", async () => {
    const db = await dbUjianHadir();
    const [baris] = await db.all<{ foreign_keys: number }>(sql`PRAGMA foreign_keys`);
    expect(baris?.foreign_keys).toBe(1);
  });
});

describe("skema Hadir", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjianHadir();
    await sediakanPengguna(db, "pgn-1");
    await sediakanPengguna(db, "pgn-2");
    await sediakanOrg(db, "org-a");
    await sediakanOrg(db, "org-b");
    await db.insert(sesiHadir).values(sesiAsas("org-a", "sesi-a"));
  });

  describe("unique (sesi, pengguna)", () => {
    it("refuses a second kehadiran of the same person in the same sesi", async () => {
      await db.insert(kehadiran).values(kehadiranAsas("org-a", "sesi-a"));
      const mesej = await semuaMesej(db.insert(kehadiran).values(kehadiranAsas("org-a", "sesi-a")));
      expect(mesej).toMatch(/UNIQUE/i);
      expect(await db.select().from(kehadiran)).toHaveLength(1);
    });
  });

  describe("pemicu kehadiran", () => {
    it("refuses an UPDATE and leaves the row unchanged", async () => {
      const asal = kehadiranAsas("org-a", "sesi-a", { id: "khd-1" });
      await db.insert(kehadiran).values(asal);
      const mesej = await semuaMesej(
        db
          .update(kehadiran)
          .set({ status: "lewat", pada: asal.pada + minit })
          .where(eq(kehadiran.id, "khd-1")),
      );
      expect(mesej).toContain("ralat.hadir.tidakBolehUbah");
      expect(await db.select().from(kehadiran)).toEqual([asal]);
    });

    it("refuses a DELETE of a non-manual row", async () => {
      await db.insert(kehadiran).values(kehadiranAsas("org-a", "sesi-a", { id: "khd-1" }));
      const mesej = await semuaMesej(db.delete(kehadiran).where(eq(kehadiran.id, "khd-1")));
      expect(mesej).toContain("ralat.hadir.tidakBolehUbah");
      expect(await db.select().from(kehadiran)).toHaveLength(1);
    });

    it("allows a DELETE of a manual row", async () => {
      await db
        .insert(kehadiran)
        .values(kehadiranAsas("org-a", "sesi-a", { id: "khd-1", manual: true, ditanda_oleh: "pgn-1" }));
      await db.delete(kehadiran).where(eq(kehadiran.id, "khd-1"));
      expect(await db.select().from(kehadiran)).toHaveLength(0);
    });
  });

  describe("composite foreign key", () => {
    // sesi-a belongs to org-a; every child row below claims org-b.
    it("refuses a jangkaan row whose sesi belongs to another organisation", async () => {
      const mesej = await semuaMesej(
        db.insert(jangkaan).values({ sesi_id: "sesi-a", pengguna_id: "pgn-2", organisasi_id: "org-b" }),
      );
      expect(mesej).toMatch(/FOREIGN KEY/i);
      expect(await db.select().from(jangkaan)).toHaveLength(0);
    });

    it("refuses a kehadiran row whose sesi belongs to another organisation", async () => {
      const mesej = await semuaMesej(db.insert(kehadiran).values(kehadiranAsas("org-b", "sesi-a")));
      expect(mesej).toMatch(/FOREIGN KEY/i);
      expect(await db.select().from(kehadiran)).toHaveLength(0);
    });

    it("refuses a kod_tetingkap row whose sesi belongs to another organisation", async () => {
      const mesej = await semuaMesej(db.insert(kodTetingkap).values(barisKod({ organisasi_id: "org-b" })));
      expect(mesej).toMatch(/FOREIGN KEY/i);
      expect(await db.select().from(kodTetingkap)).toHaveLength(0);
    });

    it("refuses a cubaan_kod row whose sesi belongs to another organisation", async () => {
      const mesej = await semuaMesej(db.insert(cubaanKod).values(barisCubaan({ organisasi_id: "org-b" })));
      expect(mesej).toMatch(/FOREIGN KEY/i);
      expect(await db.select().from(cubaanKod)).toHaveLength(0);
    });

    it("accepts the same rows under the right organisation", async () => {
      await db.insert(jangkaan).values({ sesi_id: "sesi-a", pengguna_id: "pgn-2", organisasi_id: "org-a" });
      await db.insert(kehadiran).values(kehadiranAsas("org-a", "sesi-a"));
      expect(await db.select().from(jangkaan)).toHaveLength(1);
      expect(await db.select().from(kehadiran)).toHaveLength(1);
    });
  });

  describe("CHECK constraints", () => {
    const sesiTidakSah: ReadonlyArray<[string, Partial<NilaiSesi>]> = [
      ["status dibuka with tamat set", { status: "dibuka", tamat: asas + minit }],
      ["status ditutup with tamat before mula", { status: "ditutup", tamat: asas - 1 }],
      ["status ditutup without tamat", { status: "ditutup", tamat: null }],
      ["grace 2", { grace: 2 }],
      ["panjang_minit 0", { panjang_minit: 0 }],
      ["panjang_kod 0", { panjang_kod: 0 }],
      ["saat_putaran 0", { saat_putaran: 0 }],
      ["had_salah 0", { had_salah: 0 }],
      ["saat_kunci 0", { saat_kunci: 0 }],
      ["lewat_minit -1", { lewat_minit: -1 }],
    ];

    it.each(sesiTidakSah)("refuses a sesi with %s", async (_nama, ganti) => {
      const mesej = await semuaMesej(db.insert(sesiHadir).values(sesiAsas("org-a", "sesi-x", ganti)));
      expect(mesej).toMatch(/CHECK/i);
      expect(await db.select().from(sesiHadir)).toHaveLength(1);
    });

    it("accepts the boundary values: closed at mula, lewat_minit 0, grace 0", async () => {
      await db
        .insert(sesiHadir)
        .values(sesiAsas("org-a", "sesi-x", { status: "ditutup", tamat: asas, lewat_minit: 0, grace: 0 }));
      expect(await db.select().from(sesiHadir)).toHaveLength(2);
    });

    it.each(["ab12", "", "12 34", "-1234", "12.34"])("refuses kod %j", async (kod) => {
      const mesej = await semuaMesej(db.insert(kodTetingkap).values(barisKod({ kod })));
      expect(mesej).toMatch(/CHECK/i);
      expect(await db.select().from(kodTetingkap)).toHaveLength(0);
    });

    it("accepts a kod of digits with leading zeros", async () => {
      await db.insert(kodTetingkap).values(barisKod({ kod: "000123" }));
      expect((await db.select().from(kodTetingkap))[0]?.kod).toBe("000123");
    });

    it("refuses a negative tetingkap and a negative bil", async () => {
      const a = await semuaMesej(db.insert(kodTetingkap).values(barisKod({ tetingkap: -1 })));
      const b = await semuaMesej(db.insert(cubaanKod).values(barisCubaan({ bil: -1 })));
      expect(a).toMatch(/CHECK/i);
      expect(b).toMatch(/CHECK/i);
    });

    it("refuses manual true with ditanda_oleh null, and ditanda_oleh set with manual false", async () => {
      const a = await semuaMesej(
        db.insert(kehadiran).values(kehadiranAsas("org-a", "sesi-a", { manual: true, ditanda_oleh: null })),
      );
      const b = await semuaMesej(
        db.insert(kehadiran).values(kehadiranAsas("org-a", "sesi-a", { manual: false, ditanda_oleh: "pgn-1" })),
      );
      expect(a).toMatch(/CHECK/i);
      expect(b).toMatch(/CHECK/i);
      expect(await db.select().from(kehadiran)).toHaveLength(0);
    });

    it("refuses a kehadiran status outside hadir and lewat", async () => {
      // Raw SQL: the Drizzle column enum would reject the value at compile time.
      const mesej = await semuaMesej(
        db.run(
          sql`INSERT INTO kehadiran (id, organisasi_id, sesi_id, pengguna_id, status, pada, dijangka, manual)
            VALUES ('khd-x', 'org-a', 'sesi-a', 'pgn-2', 'absen', ${asas}, 1, 0)`,
        ),
      );
      expect(mesej).toMatch(/CHECK/i);
    });
  });
});

import { fileURLToPath } from "node:url";
import { type Db, sambungDb, skema } from "@rangka/teras/pelayan";
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { jadualJurnalTempah, sediaDb } from "./sedia";
import { sumber, tempahan } from "./skema";
import { dbUjianTempah, folderMigrasiTempahUjian } from "./ujian";

const folderTeras = fileURLToPath(new URL("../../../../packages/teras/drizzle", import.meta.url));

// A fixed base instant; only the distances between instants matter in these tests.
const asas = Date.UTC(2030, 0, 1, 8, 0, 0);
const jam = 60 * 60 * 1000;

async function semuaMesej(janji: Promise<unknown>): Promise<string> {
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
  await db.insert(sumber).values({
    id: `sumber-${id}`,
    organisasi_id: id,
    nama_ms: "Bilik A",
    nama_en: "Room A",
    jenis: "bilik",
    kapasiti: null,
    aktif: true,
    dicipta_pada: asas,
    dikemas_kini_pada: asas,
  });
}

async function sediakanPengguna(db: Db): Promise<void> {
  await db.insert(skema.pengguna).values({
    id: "pgn-1",
    name: "Pengguna Rekaan",
    email: "rekaan@contoh.test",
    emailVerified: false,
    createdAt: new Date(asas),
    updatedAt: new Date(asas),
  });
}

let bilangan = 0;

function masukTempahan(
  db: Db,
  nilai: {
    org?: string;
    sumberId?: string;
    dari: number;
    hingga: number;
    status?: "menunggu" | "diluluskan" | "ditolak" | "dibatalkan";
  },
) {
  bilangan += 1;
  const org = nilai.org ?? "org-a";
  return db.insert(tempahan).values({
    id: `tmp-${bilangan}`,
    organisasi_id: org,
    sumber_id: nilai.sumberId ?? `sumber-${org}`,
    pengguna_id: "pgn-1",
    mula: asas + nilai.dari * jam,
    tamat: asas + nilai.hingga * jam,
    status: nilai.status ?? "diluluskan",
    dicipta_pada: asas,
    dikemas_kini_pada: asas,
  });
}

describe("migrasi Tempah", () => {
  it("keeps two journals side by side and a second run is a no-op", async () => {
    const db = await sambungDb(":memory:");
    const folder = { teras: folderTeras, tempah: folderMigrasiTempahUjian };

    await sediaDb(db, folder);
    const kiraJurnal = async (jadual: string) =>
      (await db.all<{ n: number }>(sql.raw(`SELECT count(*) AS n FROM ${jadual}`)))[0]?.n;
    const teras = await kiraJurnal("__drizzle_migrations");
    const tempah = await kiraJurnal(jadualJurnalTempah);
    expect(teras).toBeGreaterThan(0);
    expect(tempah).toBeGreaterThan(0);

    await sediaDb(db, folder);
    expect(await kiraJurnal("__drizzle_migrations")).toBe(teras);
    expect(await kiraJurnal(jadualJurnalTempah)).toBe(tempah);
  });

  it("creates the Tempah tables and both triggers", async () => {
    const db = await dbUjianTempah();
    const nama = await db.all<{ name: string }>(
      sql`SELECT name FROM sqlite_master WHERE name IN ('sumber', 'tempahan', 'tetapan_tempah') OR type = 'trigger'`,
    );
    expect(nama).toHaveLength(5);
  });
});

describe("pemicu bertindih", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjianTempah();
    await sediakanPengguna(db);
    await sediakanOrg(db, "org-a");
  });

  it("refuses an insert that overlaps a blocking tempahan", async () => {
    await masukTempahan(db, { dari: 2, hingga: 4, status: "menunggu" });
    const mesej = await semuaMesej(masukTempahan(db, { dari: 3, hingga: 5 }));
    expect(mesej).toContain("ralat.tempah.bertindih");
    expect(await db.select().from(tempahan)).toHaveLength(1);
  });

  it("allows back-to-back tempahan on both sides", async () => {
    await masukTempahan(db, { dari: 2, hingga: 4 });
    await masukTempahan(db, { dari: 4, hingga: 6 });
    await masukTempahan(db, { dari: 0, hingga: 2 });
    expect(await db.select().from(tempahan)).toHaveLength(3);
  });

  it.each(["ditolak", "dibatalkan"] as const)("allows an overlap when the existing row is %s", async (status) => {
    await masukTempahan(db, { dari: 2, hingga: 4, status });
    await masukTempahan(db, { dari: 2, hingga: 4 });
    expect(await db.select().from(tempahan)).toHaveLength(2);
  });

  it("allows an overlapping row that does not block itself", async () => {
    await masukTempahan(db, { dari: 2, hingga: 4 });
    await masukTempahan(db, { dari: 3, hingga: 5, status: "ditolak" });
    expect(await db.select().from(tempahan)).toHaveLength(2);
  });

  it("does not compare across sumber or organisations", async () => {
    await sediakanOrg(db, "org-b");
    await db.insert(sumber).values({
      id: "sumber-lain",
      organisasi_id: "org-a",
      nama_ms: "Bilik B",
      nama_en: "Room B",
      jenis: "bilik",
      aktif: true,
      dicipta_pada: asas,
      dikemas_kini_pada: asas,
    });
    await masukTempahan(db, { dari: 2, hingga: 4 });
    await masukTempahan(db, { sumberId: "sumber-lain", dari: 2, hingga: 4 });
    await masukTempahan(db, { org: "org-b", dari: 2, hingga: 4 });
    expect(await db.select().from(tempahan)).toHaveLength(3);
  });

  it("refuses a status change that would make two blocking rows overlap", async () => {
    await masukTempahan(db, { dari: 2, hingga: 4 });
    await masukTempahan(db, { dari: 3, hingga: 5, status: "dibatalkan" });
    const mesej = await semuaMesej(db.run(sql`UPDATE tempahan SET status = 'menunggu' WHERE mula = ${asas + 3 * jam}`));
    expect(mesej).toContain("ralat.tempah.bertindih");
  });

  it("allows a status change to a non-blocking status or without overlap", async () => {
    await masukTempahan(db, { dari: 2, hingga: 4 });
    await masukTempahan(db, { dari: 4, hingga: 6, status: "dibatalkan" });
    await db.run(sql`UPDATE tempahan SET status = 'menunggu' WHERE mula = ${asas + 4 * jam}`);
    await db.run(sql`UPDATE tempahan SET status = 'dibatalkan' WHERE mula = ${asas + 2 * jam}`);
    const status = await db.all<{ status: string }>(sql`SELECT status FROM tempahan ORDER BY mula`);
    expect(status.map((b) => b.status)).toEqual(["dibatalkan", "menunggu"]);
  });
});

describe("kekangan jadual", () => {
  let db: Db;

  beforeEach(async () => {
    db = await dbUjianTempah();
    await sediakanPengguna(db);
    await sediakanOrg(db, "org-a");
    await sediakanOrg(db, "org-b");
  });

  it("refuses a tempahan whose sumber belongs to another organisation", async () => {
    const mesej = await semuaMesej(masukTempahan(db, { org: "org-a", sumberId: "sumber-org-b", dari: 1, hingga: 2 }));
    expect(mesej).toMatch(/FOREIGN KEY/i);
    expect(await db.select().from(tempahan)).toHaveLength(0);
  });

  it("refuses an end that is not after the start", async () => {
    expect(await semuaMesej(masukTempahan(db, { dari: 3, hingga: 3 }))).toMatch(/CHECK/i);
  });

  it("refuses a capacity of zero", async () => {
    const mesej = await semuaMesej(db.run(sql`UPDATE sumber SET kapasiti = 0 WHERE id = 'sumber-org-a'`));
    expect(mesej).toMatch(/CHECK/i);
  });

  it("refuses a status outside the known set", async () => {
    await masukTempahan(db, { dari: 1, hingga: 2 });
    const mesej = await semuaMesej(db.run(sql`UPDATE tempahan SET status = 'lain' WHERE organisasi_id = 'org-a'`));
    expect(mesej).toMatch(/CHECK/i);
  });
});

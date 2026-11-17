// Write transactions of one process on one SQLite file are queued (kunciTulis.ts), so concurrent writers on two
// connections all succeed and leave no lock behind. Uses a temp file database, removed at the end.

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dalamGiliran, kunciFail } from "./kunciTulis";
import { type Db, sambungDb } from "./sambung";

describe("kunciFail", () => {
  it("keys file URLs by absolute path and gives no key to in-memory databases", () => {
    expect(kunciFail(":memory:")).toBeNull();
    expect(kunciFail("file::memory:")).toBeNull();
    expect(kunciFail("file:/tmp/a.db")).toBe("/tmp/a.db");
    expect(kunciFail("file:///tmp/a.db")).toBe("/tmp/a.db");
    expect(kunciFail("file:/tmp/a.db?mode=ro")).toBe("/tmp/a.db");
  });
});

describe("dalamGiliran", () => {
  it("runs jobs of one key one at a time, in order, and keeps going after a failure", async () => {
    const jejak: string[] = [];
    const kerja =
      (n: number, gagal = false) =>
      async () => {
        jejak.push(`mula ${n}`);
        await new Promise((r) => setTimeout(r, 5));
        jejak.push(`tamat ${n}`);
        if (gagal) throw new Error(`gagal ${n}`);
        return n;
      };
    const hasil = await Promise.allSettled([
      dalamGiliran("k", kerja(1)),
      dalamGiliran("k", kerja(2, true)),
      dalamGiliran("k", kerja(3)),
    ]);
    expect(hasil.map((h) => h.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
    expect(jejak).toEqual(["mula 1", "tamat 1", "mula 2", "tamat 2", "mula 3", "tamat 3"]);
  });
});

describe("sambungDb on a file", () => {
  let folder: string;
  let db1: Db;
  let db2: Db;

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "teras-kunci-"));
    const url = `file:${join(folder, "ujian.db")}`;
    db1 = await sambungDb(url);
    db2 = await sambungDb(url);
    await db1.run(sql`CREATE TABLE t (x INTEGER NOT NULL)`);
  });

  afterAll(async () => {
    try {
      db1?.$client.close();
      db2?.$client.close();
    } finally {
      if (folder !== undefined) await rm(folder, { recursive: true, force: true });
    }
  });

  it("lets simultaneous write transactions on two connections all commit, and leaves no lock behind", async () => {
    const bil = 8;
    await Promise.all(
      Array.from({ length: bil }, (_, i) =>
        (i % 2 === 0 ? db1 : db2).transaction(async (tx) => {
          await tx.run(sql`INSERT INTO t (x) VALUES (${i})`);
          await new Promise((r) => setTimeout(r, 2)); // hold the transaction across an event-loop turn
          await tx.run(sql`INSERT INTO t (x) VALUES (${i + 100})`);
        }),
      ),
    );
    await db1.run(sql`INSERT INTO t (x) VALUES (-1)`);
    await db2.run(sql`INSERT INTO t (x) VALUES (-2)`);
    const baris = await db2.all<{ n: number }>(sql`SELECT count(*) AS n FROM t`);
    expect(baris[0]?.n).toBe(2 * bil + 2);
  });
});

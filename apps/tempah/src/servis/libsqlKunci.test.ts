// Records the libsql driver behaviour that `packages/teras/src/db/kunciTulis.ts` works around (found by property P10):
// after a connection gets SQLITE_BUSY, its next statement leaves it holding a lock, and other writers are then locked
// out. Uses raw clients with no busy timeout, not `sambungDb`. If this test starts failing after a libsql upgrade, the
// driver no longer behaves this way: re-check whether the in-process queue is still needed.

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { expect, it } from "vitest";

it("libsql: a connection that got SQLITE_BUSY keeps a lock after its next statement", async () => {
  const folder = await mkdtemp(join(tmpdir(), "tempah-libsql-"));
  const url = `file:${join(folder, "d.db")}`;
  const c1 = createClient({ url });
  const c2 = createClient({ url });
  try {
    await c1.execute("CREATE TABLE t (x INTEGER)");
    const tx = await c1.transaction("write");
    await tx.execute("INSERT INTO t VALUES (1)");
    await expect(c2.execute("INSERT INTO t VALUES (2)")).rejects.toThrow(/SQLITE_BUSY/);
    await tx.commit();
    await c2.execute("SELECT count(*) FROM t");
    await expect(c1.execute("INSERT INTO t VALUES (3)")).rejects.toThrow(/SQLITE_BUSY/);
  } finally {
    c1.close();
    c2.close();
    await rm(folder, { recursive: true, force: true });
  }
});

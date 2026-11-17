// Property P10. Validates R6.
// For all N in 2…8 simultaneous `buatTempahan` calls on two connections to one database FILE, with pairwise overlapping
// ranges on one sumber: exactly one call returns `ok`, every other call returns the conflict result
// `ralat.tempah.bertindih`, and the table holds exactly one blocking row for that sumber.
// Every range contains the same pivot slot, so any two of them overlap. Limits come from the generated settings.
// A fresh temp folder holds the file; it is removed in `afterAll`. Few runs: each run races real writers.

import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Db, sambungDb } from "@rangka/teras/pelayan";
import { and, eq, inArray } from "drizzle-orm";
import fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sediaDb } from "../db/sedia";
import { tempahan } from "../db/skema";
import { folderMigrasiTempahUjian } from "../db/ujian";
import { tempatanKeUtc } from "../domain/waktu";
import { arbTetapanTempah } from "../ujian/penjana";
import { sediakanOrg, waktuSemuaHari } from "../ujian/servis";
import { buatTempahan } from "./tempahan";

const folderTeras = fileURLToPath(new URL("../../../../packages/teras/drizzle", import.meta.url));
const masaHad = 120_000;
const TARIKH = "2030-01-07";
const SEKARANG = new Date(tempatanKeUtc(TARIKH, 0, "UTC") ?? 0);
/** Slot index every range contains. Ranges start at least one slot after midnight. */
const PIVOT = 4;
/** Slot lengths up to an hour keep every range inside the day. */
const arbTetapan = arbTetapanTempah.filter((t) => t.panjangSlotMinit <= 60);

let folder: string;
let db1: Db;
let db2: Db;
let nombor = 0;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "tempah-serentak-"));
  const url = `file:${join(folder, "ujian.db")}`;
  const folders = { teras: folderTeras, tempah: folderMigrasiTempahUjian };
  db1 = await sambungDb(url);
  await sediaDb(db1, folders);
  db2 = await sambungDb(url);
  await sediaDb(db2, folders); // the migrations are already applied, so this is a no-op
}, masaHad);

afterAll(async () => {
  try {
    db1?.$client.close();
    db2?.$client.close();
  } finally {
    if (folder !== undefined) await rm(folder, { recursive: true, force: true });
  }
});

describe("P10 simultaneous bookings", { timeout: masaHad }, () => {
  it("accepts exactly one of N overlapping requests made at the same time on two connections", async () => {
    await fc.assert(
      fc.asyncProperty(
        arbTetapan,
        fc.array(fc.record({ sebelum: fc.nat(), selepas: fc.nat() }), { minLength: 2, maxLength: 8 }),
        async (tetapan, bentuk) => {
          const slot = tetapan.panjangSlotMinit;
          const bilMaks = tetapan.panjangMaksMinit / slot;
          nombor += 1;
          const p = await sediakanOrg(db1, `org-s${nombor}`, {
            zon: "UTC",
            waktuOperasi: waktuSemuaHari(),
            tetapan,
          });
          const sumberId = p.sumberIds[0] ?? "";

          // Each range holds the pivot slot and at most `bilMaks` slots.
          const permintaan = bentuk.map((b, i) => {
            const sebelum = b.sebelum % Math.min(PIVOT, bilMaks);
            const selepas = b.selepas % Math.min(PIVOT, bilMaks - sebelum);
            const mulaIdx = PIVOT - sebelum;
            const bil = sebelum + 1 + selepas;
            return buatTempahan(i % 2 === 0 ? db1 : db2, {
              organisasiId: p.organisasiId,
              aktorId: p.stafId,
              sumberId,
              tarikh: TARIKH,
              mulaSlot: mulaIdx * slot,
              tamatSlot: (mulaIdx + bil) * slot,
              sekarang: SEKARANG,
            });
          });
          const hasil = await Promise.all(permintaan);

          expect(hasil.filter((h) => h.ok)).toHaveLength(1);
          for (const h of hasil) if (!h.ok) expect(h.ralat).toBe("ralat.tempah.bertindih");

          const sekat = await db1
            .select({ id: tempahan.id })
            .from(tempahan)
            .where(and(eq(tempahan.sumber_id, sumberId), inArray(tempahan.status, ["menunggu", "diluluskan"])));
          expect(sekat).toHaveLength(1);
        },
      ),
      { numRuns: 10 },
    );
  });

  it("two connections see each other's committed booking", async () => {
    nombor += 1;
    const p = await sediakanOrg(db1, `org-s${nombor}`, { zon: "UTC", waktuOperasi: waktuSemuaHari() });
    const sumberId = p.sumberIds[0] ?? "";
    const slot = p.tetapan.panjangSlotMinit;
    const param = {
      organisasiId: p.organisasiId,
      aktorId: p.stafId,
      sumberId,
      tarikh: TARIKH,
      mulaSlot: slot,
      tamatSlot: 2 * slot,
      sekarang: SEKARANG,
    };
    expect((await buatTempahan(db1, param)).ok).toBe(true);
    expect(await buatTempahan(db2, param)).toMatchObject({ ok: false, ralat: "ralat.tempah.bertindih" });
  });
});

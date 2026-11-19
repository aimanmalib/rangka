// The runner over the REAL services (`pelaksanaDb.ts`) against the reference model, step by step: the model-based check the
// runner was built for. Only `daftar`, `tutup` and `majuMasa` are generated (`tandaManual` arrives with task 25).
// A disagreement is reported with the operations up to the first differing step; neither side is adjusted to fit the other.

import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { denganDb } from "./bantuProperti";
import { sediakanPelaksanaDb } from "./pelaksanaDb";
import { arbAcak, arbAhli, arbMula, arbOperasi } from "./penjana";
import { arbSetelanDb } from "./penjanaDb";
import { huraikanPerbezaan, jalankanOperasi, pilihanJalan } from "./servis";

vi.setConfig({ testTimeout: 120_000 });

const arbSetelanDanOperasi = arbSetelanDb.chain((setelan) =>
  fc.tuple(
    fc.constant(setelan),
    arbOperasi({ panjangKod: setelan.panjangKod, jenis: ["daftar", "tutup", "majuMasa"], panjangMaks: 20 }),
  ),
);

describe("pelaksanaDb", () => {
  it("agrees with the reference model on every step of generated runs", async () => {
    await fc.assert(
      fc.asyncProperty(arbSetelanDanOperasi, arbMula, arbAhli, arbAcak, async ([setelan, ops], mula, orang, benih) => {
        await denganDb(async (db) => {
          const pelaksana = await sediakanPelaksanaDb(db, { orang, orangLuarId: "orang-luar", acak: benih.baru() });
          const k = await jalankanOperasi(ops, pelaksana, pilihanJalan({ setelan, mula, orang }));
          expect(k.sepadan, huraikanPerbezaan(k)).toBe(true);
        });
      }),
      { numRuns: 20 },
    );
  });

  it("refuses a manual mark clearly until task 25 exists", async () => {
    await denganDb(async (db) => {
      const orang = [{ id: "orang-1", peranan: "staf" as const }];
      const pelaksana = await sediakanPelaksanaDb(db, { orang, orangLuarId: "orang-luar", acak: () => 0 });
      await expect(pelaksana.tandaManual({ sesiId: "x", aktorId: "orang-1", sasaranId: "orang-1" })).rejects.toThrow(
        /task 25/,
      );
    });
  });
});

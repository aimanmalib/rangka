// Concurrency test of the rate limit (demo D8, task 11): two connections on one FILE database, N + K starts of one address
// split over both at once. Exactly N are `ok`, K are `had`, one `demo.had` audit entry is written, the counter is N + K.
// Few runs: each run makes a temp database file (removed afterwards).

import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buatOrganisasi } from "../db/ujian";
import { denganDuaSambungan } from "../ujian/failDuaSambungan";
import { auditHad, barisHad, idTemplatHad, mulaHad } from "./ujian";

const MASA_HAD = 30_000;
const T0 = Date.UTC(2030, 5, 1, 8, 0, 0);

describe("semakHad on two connections (property)", { timeout: MASA_HAD }, () => {
  it("N allowed, K refused, one audit entry, counter N + K", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), fc.integer({ min: 1, max: 4 }), async (n, k) => {
        await denganDuaSambungan(async (db1, db2) => {
          await buatOrganisasi(db1, idTemplatHad, "templat-had");
          const had = { permulaan: n, tetingkapMinit: 10 };
          const hasil = await Promise.all(
            Array.from({ length: n + k }, (_, i) =>
              mulaHad(i % 2 === 0 ? db1 : db2, { aplikasi: "tempah", ip: "198.51.100.9", sekarang: T0, had }),
            ),
          );
          expect(hasil.filter((h) => h.jenis === "ok")).toHaveLength(n);
          expect(hasil.filter((h) => h.jenis === "had")).toHaveLength(k);
          expect(await auditHad(db1)).toHaveLength(1);
          const baris = await barisHad(db1);
          expect(baris).toHaveLength(1);
          expect(baris[0]?.bil).toBe(n + k);
        });
      }),
      { numRuns: 8 },
    );
  });
});

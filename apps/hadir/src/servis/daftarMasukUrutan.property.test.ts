// Property P6 through the real services. Validates R5, R7.
// For all generated sequences of check-ins, closes and clock steps by any members (and a non-member): after EVERY step the
// table holds at most one kehadiran per (sesi, pengguna); the first row of a person (its `pada` and `status`) never
// changes; and at the end x (the projector count) equals the number of distinct expected people marked. The reference is
// a map person -> first row, filled from the `ok` answers. Manual marks join with task 25.
// The same runs are also checked step by step against the reference model (`pelaksanaDb.test.ts` reports a disagreement).

import type { Db } from "@rangka/teras/pelayan";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { kehadiran } from "../db/skema";
import { denganDb } from "../ujian/bantuProperti";
import type { BarisKehadiran, HasilDaftar, HasilTutup, PelaksanaHadir } from "../ujian/jenis";
import { type PelaksanaDb, sediakanPelaksanaDb } from "../ujian/pelaksanaDb";
import { arbAcak, arbAhli, arbMula, arbOperasi } from "../ujian/penjana";
import { arbSetelanDb } from "../ujian/penjanaDb";
import { jalankanOperasi, pilihanJalan } from "../ujian/servis";
import { bacaDenyut } from "./denyut";

vi.setConfig({ testTimeout: 120_000 });

const kunci = (sesiId: string, orang: string) => `${sesiId}\u0000${orang}`;

/** Delegates to the real implementation and checks the P6 invariants after every check-in and close. */
class PemeriksaP6 implements PelaksanaHadir {
  /** (sesi, person) -> the first row, from the `ok` answers. */
  readonly pertama = new Map<string, { pada: number; status: string }>();

  constructor(
    private readonly asal: PelaksanaDb,
    private readonly db: Db,
  ) {}

  private async periksa(): Promise<void> {
    const semua = await this.db.select().from(kehadiran);
    const dilihat = new Set<string>();
    for (const b of semua) {
      const k = kunci(b.sesi_id, b.pengguna_id);
      expect(dilihat.has(k), `two rows for ${b.pengguna_id} in ${b.sesi_id}`).toBe(false);
      dilihat.add(k);
      const ref = this.pertama.get(k);
      expect(ref, `row without an ok answer: ${k}`).toBeDefined();
      expect({ pada: b.pada, status: b.status }).toEqual(ref);
    }
    expect(dilihat.size).toBe(this.pertama.size);
  }

  async daftar(p: { sesiId: string; aktorId: string; kod: string }): Promise<HasilDaftar> {
    const h = await this.asal.daftar(p);
    const k = kunci(p.sesiId, p.aktorId);
    if (h.jenis === "ok") {
      expect(this.pertama.has(k), "a second ok for one person").toBe(false);
      this.pertama.set(k, { pada: h.pada, status: h.status });
    }
    if (h.jenis === "sudahHadir") expect(h.pada).toBe(this.pertama.get(k)?.pada);
    await this.periksa();
    return h;
  }

  async tutup(p: { sesiId: string; aktorId: string }): Promise<HasilTutup> {
    const h = await this.asal.tutup(p);
    await this.periksa();
    return h;
  }

  buka = (p: Parameters<PelaksanaHadir["buka"]>[0]) => this.asal.buka(p);
  tandaManual = (p: Parameters<PelaksanaHadir["tandaManual"]>[0]) => this.asal.tandaManual(p);
  senaraiKehadiran = (id: string): Promise<BarisKehadiran[]> => this.asal.senaraiKehadiran(id);
  kodTersimpan = (id: string) => this.asal.kodTersimpan(id);
  tunjukKod = (id: string) => this.asal.tunjukKod(id);
  majuMasa = (t: number) => this.asal.majuMasa(t);
}

const arbJalan = arbSetelanDb.chain((setelan) =>
  fc.record({
    setelan: fc.constant(setelan),
    mula: arbMula,
    orang: arbAhli,
    benih: arbAcak,
    ops: arbOperasi({ panjangKod: setelan.panjangKod, jenis: ["daftar", "tutup", "majuMasa"], panjangMaks: 25 }),
  }),
);

describe("P6 one kehadiran per person per sesi, and the first row stays", () => {
  it("holds after every step, and x equals the distinct expected people marked", async () => {
    await fc.assert(
      fc.asyncProperty(arbJalan, async ({ setelan, mula, orang, benih, ops }) => {
        await denganDb(async (db) => {
          const asal = await sediakanPelaksanaDb(db, { orang, orangLuarId: "orang-luar", acak: benih.baru() });
          const pemeriksa = new PemeriksaP6(asal, db);
          const pilihan = pilihanJalan({ setelan, mula, orang });
          const k = await jalankanOperasi(ops, pemeriksa, pilihan);

          // x of each sesi, from the projector payload at the final clock, against the reference map.
          const akhir = k.langkah.reduce((t, l) => (l.sebenar.jenis === "masa" ? l.sebenar.sekarang : t), mula);
          for (const s of pilihan.sesi) {
            const jangka = new Set(s.jangkaanIds);
            const ditanda = [...pemeriksa.pertama.keys()]
              .map((kk) => kk.split("\u0000"))
              .filter(([sesiId]) => sesiId === s.id)
              .map(([, id]) => id ?? "");
            const x = ditanda.filter((id) => jangka.has(id)).length;
            const d = await bacaDenyut(db, {
              organisasiId: asal.organisasiId,
              aktorId: asal.pembukaId,
              sesiId: s.id,
              sekarang: akhir,
              acak: benih.baru(),
            });
            expect(d.ok && d.denyut.kiraan).toEqual({ x, y: jangka.size, tambahan: ditanda.length - x });
          }
        });
      }),
      { numRuns: 20 },
    );
  });
});

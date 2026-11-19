// Property P12 through the real services. Validates R6, R7, R8.
// For generated runs of check-ins (right, wrong, expired and malformed codes), closes, lockouts and clock steps, with long
// codes (8 digits or more, up to the config maximum) and a seeded random source: no audit row of the organisation holds a
// key named `kod` at any depth; no scalar of `butiran` or `sasaran` equals a kod ever stored for the sesi or a full-length
// value someone typed; and none of those values appears as a substring of the serialised row. Every kod is collected while
// the run goes (after each call, so a close cannot erase it before it is seen).

import { skema } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { bentukKodSah } from "../domain/kod";
import { hadTetapanHadir } from "../tetapan/skema";
import { denganDb } from "../ujian/bantuProperti";
import type { HasilDaftar, HasilTutup, KodTersimpan, PelaksanaHadir } from "../ujian/jenis";
import { type PelaksanaDb, sediakanPelaksanaDb } from "../ujian/pelaksanaDb";
import { arbAcak, arbAhli, arbMula, arbOperasi } from "../ujian/penjana";
import { arbSetelanKodPanjang } from "../ujian/penjanaDb";
import { jalankanOperasi, pilihanJalan } from "../ujian/servis";

vi.setConfig({ testTimeout: 120_000 });

/** Delegates to the real implementation and records every stored kod and every full-length typed value. */
class Pengumpul implements PelaksanaHadir {
  readonly rahsia = new Set<string>();

  constructor(
    private readonly asal: PelaksanaDb,
    private readonly sesiIds: readonly string[],
    private readonly panjangKod: number,
  ) {}

  private async kumpul(): Promise<void> {
    for (const id of this.sesiIds) for (const k of await this.asal.kodTersimpan(id)) this.rahsia.add(k.kod);
  }

  async daftar(p: { sesiId: string; aktorId: string; kod: string }): Promise<HasilDaftar> {
    if (bentukKodSah(p.kod, this.panjangKod)) this.rahsia.add(p.kod);
    await this.kumpul();
    const h = await this.asal.daftar(p);
    await this.kumpul();
    return h;
  }

  async tutup(p: { sesiId: string; aktorId: string }): Promise<HasilTutup> {
    await this.kumpul();
    return this.asal.tutup(p);
  }

  async tunjukKod(id: string): Promise<string | null> {
    const kod = await this.asal.tunjukKod(id);
    if (kod !== null) this.rahsia.add(kod);
    return kod;
  }

  async kodTersimpan(id: string): Promise<KodTersimpan[]> {
    const k = await this.asal.kodTersimpan(id);
    for (const x of k) this.rahsia.add(x.kod);
    return k;
  }

  buka = (p: Parameters<PelaksanaHadir["buka"]>[0]) => this.asal.buka(p);
  tandaManual = (p: Parameters<PelaksanaHadir["tandaManual"]>[0]) => this.asal.tandaManual(p);
  senaraiKehadiran = (id: string) => this.asal.senaraiKehadiran(id);
  majuMasa = (t: number) => this.asal.majuMasa(t);
}

/** Every key and every scalar of a JSON value, at any depth. */
function jelajah(nilai: unknown, kunci: string[], skalar: unknown[]): void {
  if (Array.isArray(nilai)) for (const v of nilai) jelajah(v, kunci, skalar);
  else if (nilai !== null && typeof nilai === "object") {
    for (const [k, v] of Object.entries(nilai)) {
      kunci.push(k);
      jelajah(v, kunci, skalar);
    }
  } else skalar.push(nilai);
}

const arbJalan = arbSetelanKodPanjang(8).chain((setelan) =>
  fc.record({
    // A low limit (still inside the config bounds) makes lockouts, and their audit entry, frequent.
    setelan: fc.constant({
      ...setelan,
      hadSalah: Math.max(hadTetapanHadir.hadSalah.min, Math.min(setelan.hadSalah, 3)),
    }),
    mula: arbMula,
    orang: arbAhli,
    benih: arbAcak,
    ops: arbOperasi({ panjangKod: setelan.panjangKod, jenis: ["daftar", "tutup", "majuMasa"], panjangMaks: 25 }),
  }),
);

describe("P12 no kod in the audit log", () => {
  it("never writes a stored or typed kod into any audit row", async () => {
    await fc.assert(
      fc.asyncProperty(arbJalan, async ({ setelan, mula, orang, benih, ops }) => {
        await denganDb(async (db) => {
          const asal = await sediakanPelaksanaDb(db, { orang, orangLuarId: "orang-luar", acak: benih.baru() });
          const pilihan = pilihanJalan({ setelan, mula, orang });
          const pengumpul = new Pengumpul(
            asal,
            pilihan.sesi.map((s) => s.id),
            setelan.panjangKod,
          );
          await jalankanOperasi(ops, pengumpul, pilihan);

          const audit = await db.select().from(skema.audit).where(eq(skema.audit.organisasi_id, asal.organisasiId));
          expect(audit.length).toBeGreaterThan(0);
          for (const baris of audit) {
            const kunci: string[] = [];
            const skalar: unknown[] = [baris.sasaran];
            jelajah(baris.butiran, kunci, skalar);
            expect(kunci, baris.tindakan).not.toContain("kod");
            const teks = JSON.stringify(baris);
            for (const r of pengumpul.rahsia) {
              expect(
                skalar.some((s) => String(s) === r),
                `${baris.tindakan} holds a kod as a value`,
              ).toBe(false);
              expect(teks.includes(r), `${baris.tindakan} holds a kod in its text`).toBe(false);
            }
          }
        });
      }),
      { numRuns: 20 },
    );
  });
});

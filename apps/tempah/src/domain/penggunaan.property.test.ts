// Property P15 (design.md): utilisation maths. Validates R13 (and R4 for the local-midnight cut).
// - used minutes = sum of the intersections of `diluluskan` tempahan with the period (cut at local midnight);
// - other statuses add nothing; closed days add no available minutes;
// - utilisation is within 0–100 when tempahan lie inside opening hours and do not overlap within one sumber.
// The reference below is written from the R13 text, not from the implementation. Limits come from generated values.

import { type Tetapan, tambahHari } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { arbStatus, arbTarikh, arbWaktuOperasi, arbZon } from "../ujian/penjana";
import { julatHari } from "./hari";
import { type HasilPenggunaan, hitungPenggunaan, type TempahanLaporan } from "./penggunaan";
import { hariMingguTarikh, minitDariJam, tempatanKeUtc } from "./waktu";

const MS_MINIT = 60_000;
const sumberIds = ["s0", "s1", "s2"];
const numRuns = 50;
// Zone maths runs through `Intl`; on a loaded CI machine that is slow, so each case gets 30 s like the other zone files.

// Two weeks cover every weekday pairing; a whole month is covered by the worked examples in penggunaan.test.ts.
const arbHari = fc.integer({ min: 1, max: 14 });

type Waktu = Tetapan["waktuOperasi"];

function senaraiHari(dari: string, bil: number): string[] {
  return Array.from({ length: bil }, (_, i) => tambahHari(dari, i));
}

/** Instants of the opening window of a local day, or `null` when closed or when an end falls in a clock gap. */
function tingkap(tarikh: string, waktu: Waktu, zon: string): { buka: number; tutup: number } | null {
  const hari = waktu[hariMingguTarikh(tarikh)];
  if (hari === null) return null;
  const buka = tempatanKeUtc(tarikh, minitDariJam(hari.buka), zon);
  const tutup = tempatanKeUtc(tarikh, minitDariJam(hari.tutup), zon);
  return buka === null || tutup === null || tutup <= buka ? null : { buka, tutup };
}

/** The last local date of the period and its UTC bounds (local midnight to local midnight). */
function tempoh(dari: string, bil: number, zon: string) {
  const hingga = tambahHari(dari, bil - 1);
  const awal = julatHari(dari, zon);
  const akhir = julatHari(hingga, zon);
  if (awal === null || akhir === null) throw new Error("generated dates must be real");
  return { hingga, mula: awal.mula, tamat: akhir.tamat };
}

/** Every row of a result plus its total row. */
function semuaBaris(hasil: HasilPenggunaan | null) {
  if (hasil === null) throw new Error("expected a result for real dates");
  return [...hasil.baris, hasil.jumlah];
}

describe("P15: used minutes", () => {
  const arbTempahan = fc.record({
    sumberIdx: fc.integer({ min: 0, max: 2 }),
    mulaMinit: fc.integer({ min: -2 * 1440, max: 16 * 1440 }),
    panjang: fc.integer({ min: 1, max: 4000 }),
    status: arbStatus,
  });

  it("equal the summed overlap of approved tempahan with the period; other statuses add nothing", () => {
    fc.assert(
      fc.property(
        arbZon,
        arbTarikh,
        arbHari,
        arbWaktuOperasi,
        fc.array(arbTempahan, { maxLength: 20 }),
        (zon, dari, bil, waktuOperasi, mentah) => {
          const p = tempoh(dari, bil, zon);
          const tempahan: TempahanLaporan[] = mentah.map((t) => {
            const mula = p.mula + t.mulaMinit * MS_MINIT;
            return {
              sumberId: sumberIds[t.sumberIdx] ?? "",
              mula,
              tamat: mula + t.panjang * MS_MINIT,
              status: t.status,
            };
          });
          const asas = { dari, hingga: p.hingga, zonMasa: zon, waktuOperasi, sumberIds };
          const hasil = hitungPenggunaan({ ...asas, tempahan });
          if (hasil === null) throw new Error("expected a result for real dates");

          for (const id of sumberIds) {
            const milik = tempahan.filter((t) => t.sumberId === id && t.status === "diluluskan");
            const sepunya = milik.map((t) => Math.max(0, Math.min(t.tamat, p.tamat) - Math.max(t.mula, p.mula)));
            const baris = hasil.baris.find((b) => b.sumberId === id);
            expect(baris?.minitDitempah).toBe(sepunya.reduce((x, y) => x + y, 0) / MS_MINIT);
            expect(baris?.bil).toBe(sepunya.filter((n) => n > 0).length);
          }

          // Dropping every tempahan that is not approved changes nothing.
          const hanyaLulus = tempahan.filter((t) => t.status === "diluluskan");
          expect(hitungPenggunaan({ ...asas, tempahan: hanyaLulus })).toEqual(hasil);
        },
      ),
      { numRuns },
    );
  }, 30_000);
});

describe("P15: available minutes", () => {
  it("are the sum of the real opening minutes of the open days; closed days add nothing", () => {
    fc.assert(
      fc.property(arbZon, arbTarikh, arbHari, arbWaktuOperasi, (zon, dari, bil, waktuOperasi) => {
        const p = tempoh(dari, bil, zon);
        const hasil = hitungPenggunaan({
          dari,
          hingga: p.hingga,
          zonMasa: zon,
          waktuOperasi,
          sumberIds: ["s0"],
          tempahan: [],
        });
        const tersedia = hasil?.baris[0]?.minitTersedia ?? Number.NaN;

        const hariBuka = senaraiHari(dari, bil).filter((d) => waktuOperasi[hariMingguTarikh(d)] !== null);
        const tingkapBuka = hariBuka.map((d) => tingkap(d, waktuOperasi, zon));
        const acuan = tingkapBuka.reduce((n, w) => n + (w === null ? 0 : (w.tutup - w.buka) / MS_MINIT), 0);
        // A window end inside a clock gap moves to the next real time, so it can only add minutes to the reference.
        expect(tersedia).toBeGreaterThanOrEqual(acuan);
        if (tingkapBuka.every((w) => w !== null)) expect(tersedia).toBe(acuan);
        // Never more than the open days can hold, even with a 25-hour day. A closed day adds nothing.
        expect(tersedia).toBeLessThanOrEqual(hariBuka.length * 25 * 60);
      }),
      { numRuns },
    );
  }, 30_000);

  it("are 0 and the percentage is null when every day is closed", () => {
    const tutup: Waktu = { isn: null, sel: null, rab: null, kha: null, jum: null, sab: null, aha: null };
    fc.assert(
      fc.property(arbZon, arbTarikh, arbHari, (zon, dari, bil) => {
        const p = tempoh(dari, bil, zon);
        const lulus: TempahanLaporan = {
          sumberId: "s0",
          mula: p.mula,
          tamat: p.mula + 60 * MS_MINIT,
          status: "diluluskan",
        };
        const hasil = hitungPenggunaan({
          dari,
          hingga: p.hingga,
          zonMasa: zon,
          waktuOperasi: tutup,
          sumberIds: ["s0"],
          tempahan: [lulus],
        });
        expect(hasil?.baris[0]).toMatchObject({ minitTersedia: 0, minitDitempah: 60, peratus: null });
        expect(hasil?.jumlah.peratus).toBeNull();
      }),
      { numRuns },
    );
  }, 30_000);
});

describe("P15: utilisation", () => {
  // At most one tempahan per open day, on one of the sumber, placed inside that day's window by two percentages.
  const arbPilihan = fc.array(
    fc.tuple(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 2 })),
    { maxLength: 14 },
  );

  it("is within 0–100 when tempahan lie inside opening hours and do not overlap", () => {
    fc.assert(
      fc.property(arbZon, arbTarikh, arbHari, arbWaktuOperasi, arbPilihan, (zon, dari, bil, waktuOperasi, pilihan) => {
        const p = tempoh(dari, bil, zon);
        const tempahan: TempahanLaporan[] = [];
        senaraiHari(dari, bil).forEach((d, i) => {
          const w = tingkap(d, waktuOperasi, zon);
          const pil = pilihan[i];
          if (w === null || pil === undefined) return;
          const panjang = (w.tutup - w.buka) / MS_MINIT;
          const x = Math.floor((panjang * Math.min(pil[0], pil[1])) / 100);
          const y = Math.floor((panjang * Math.max(pil[0], pil[1])) / 100);
          if (y > x) {
            tempahan.push({
              sumberId: sumberIds[pil[2]] ?? "",
              mula: w.buka + x * MS_MINIT,
              tamat: w.buka + y * MS_MINIT,
              status: "diluluskan",
            });
          }
        });
        const hasil = hitungPenggunaan({ dari, hingga: p.hingga, zonMasa: zon, waktuOperasi, sumberIds, tempahan });
        for (const baris of semuaBaris(hasil)) {
          expect(baris.minitDitempah).toBeLessThanOrEqual(baris.minitTersedia);
          if (baris.minitTersedia === 0) {
            expect(baris.peratus).toBeNull();
          } else {
            expect(baris.peratus).toBeGreaterThanOrEqual(0);
            expect(baris.peratus).toBeLessThanOrEqual(100);
          }
        }
      }),
      { numRuns },
    );
  }, 30_000);

  it("is never NaN or infinite, whatever the input", () => {
    fc.assert(
      fc.property(arbZon, arbTarikh, arbHari, arbWaktuOperasi, arbStatus, (zon, dari, bil, waktuOperasi, status) => {
        const p = tempoh(dari, bil, zon);
        const tempahan = [{ sumberId: "s0", mula: p.mula - 5_000_000, tamat: p.tamat + 5_000_000, status }];
        const hasil = hitungPenggunaan({
          dari,
          hingga: p.hingga,
          zonMasa: zon,
          waktuOperasi,
          sumberIds: ["s0"],
          tempahan,
        });
        for (const baris of semuaBaris(hasil)) {
          expect(baris.peratus === null || Number.isFinite(baris.peratus)).toBe(true);
        }
      }),
      { numRuns },
    );
  }, 30_000);
});

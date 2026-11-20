// Property P19 (design.md): the attendance report. Validates R13 and R4.
// For all periods, zones and sesi sets:
// - a sesi is in the report iff the local date of its `mula` lies between `dari` and `hingga`;
// - per-person counts include only sesi the person was expected in, and only final sesi;
// - a sesi that is not final never enters `dijangka` or `peratus`, and is counted in `belumMuktamad`;
// - extras never count: adding marks by people who are on no list changes no person row and no x, y or percentage.
// The reference below is written from the R13 text. The period oracle reads the local date with `bacaanTempatan`,
// not with `julatHari`, so it does not share the cut with the code under test.

import { bacaanTempatan } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { arbKesLaporan, type KesLaporan } from "../ujian/penjanaLaporan";
import { binaLaporan, type SesiLaporan } from "./laporan";

const numRuns = 150;
const MS_MINIT = 60_000;

/** Final: stored closed, or past its planned end. From R2, not from `keadaanBerkesan`. */
function muktamadRujukan(s: SesiLaporan, sekarang: number): boolean {
  return s.status === "ditutup" || sekarang >= s.mula + s.panjangMinit * MS_MINIT;
}

function dalamRujukan(s: SesiLaporan, k: KesLaporan): boolean {
  const tarikh = bacaanTempatan(k.zonMasa, s.mula).tarikh;
  return tarikh >= k.tempoh.dari && tarikh <= k.tempoh.hingga;
}

function laporkan(k: KesLaporan) {
  return binaLaporan({ tempoh: k.tempoh, zonMasa: k.zonMasa, sesi: k.sesi, sekarang: k.sekarang });
}

describe("P19: report", () => {
  it("lists a sesi iff the local date of its mula is in the period, sorted by mula then id", () => {
    fc.assert(
      fc.property(arbKesLaporan, (k) => {
        const jangka = k.sesi
          .filter((s) => dalamRujukan(s, k))
          .sort((a, b) => a.mula - b.mula || (a.id < b.id ? -1 : 1))
          .map((s) => s.id);
        expect(laporkan(k).sesi.map((b) => b.sesiId)).toEqual(jangka);
      }),
      { numRuns },
    );
  });

  it("counts a person only in final sesi they were expected in, and keeps not-final sesi out of the percentage", () => {
    fc.assert(
      fc.property(arbKesLaporan, (k) => {
        const dalam = k.sesi.filter((s) => dalamRujukan(s, k));
        const hasil = laporkan(k);

        const orang = new Set(dalam.flatMap((s) => s.jangkaan));
        expect(hasil.orang.map((o) => o.penggunaId).sort()).toEqual([...orang].sort());

        for (const o of hasil.orang) {
          let dijangka = 0;
          let hadir = 0;
          let lewat = 0;
          let belum = 0;
          for (const s of dalam) {
            if (!s.jangkaan.includes(o.penggunaId)) continue; // an extra mark here is never counted for the person
            if (!muktamadRujukan(s, k.sekarang)) {
              belum += 1;
              continue;
            }
            dijangka += 1;
            const tanda = s.kehadiran.find((r) => r.penggunaId === o.penggunaId);
            if (tanda?.status === "hadir") hadir += 1;
            if (tanda?.status === "lewat") lewat += 1;
          }
          expect(o).toMatchObject({ dijangka, hadir, lewat, hadirJumlah: hadir + lewat, belumMuktamad: belum });
          if (dijangka === 0) expect(o.peratus).toBeNull();
          else expect(o.peratus).toBeCloseTo((100 * (hadir + lewat)) / dijangka, 9);
        }
      }),
      { numRuns },
    );
  });

  it("totals the final sesi only and counts the others as not final", () => {
    fc.assert(
      fc.property(arbKesLaporan, (k) => {
        const dalam = k.sesi.filter((s) => dalamRujukan(s, k));
        const akhir = dalam.filter((s) => muktamadRujukan(s, k.sekarang));
        const hasil = laporkan(k);

        const y = akhir.reduce((n, s) => n + s.jangkaan.length, 0);
        const hadirJumlah = akhir.reduce(
          (n, s) => n + s.jangkaan.filter((id) => s.kehadiran.some((r) => r.penggunaId === id)).length,
          0,
        );
        expect(hasil.jumlah.y).toBe(y);
        expect(hasil.jumlah.hadir + hasil.jumlah.lewat).toBe(hadirJumlah);
        expect(hasil.jumlah.tidakHadir).toBe(y - hadirJumlah);
        expect(hasil.jumlah.bilBelumMuktamad).toBe(dalam.length - akhir.length);
        if (y === 0) expect(hasil.jumlah.peratus).toBeNull();
        else expect(hasil.jumlah.peratus).toBeCloseTo((100 * hadirJumlah) / y, 9);
        for (const b of hasil.sesi) {
          const s = dalam.find((d) => d.id === b.sesiId);
          if (s === undefined) throw new Error(`report lists ${b.sesiId}, which is not in the period`);
          expect(b.muktamad).toBe(muktamadRujukan(s, k.sekarang));
          expect(b.y).toBe(s.jangkaan.length);
        }
      }),
      { numRuns },
    );
  });

  it("is not changed by marks of people who are on no expected list, except for the extras count", () => {
    fc.assert(
      fc.property(arbKesLaporan, (k) => {
        const asal = laporkan(k);
        const tambah = laporkan({
          ...k,
          sesi: k.sesi.map((s) => ({
            ...s,
            kehadiran: [
              ...s.kehadiran,
              { penggunaId: "luar-1", status: "hadir" },
              { penggunaId: "luar-2", status: "lewat" },
            ],
          })),
        });
        expect(tambah.orang).toEqual(asal.orang);
        expect(tambah.sesi.map(({ tambahan: _t, ...b }) => b)).toEqual(asal.sesi.map(({ tambahan: _t, ...b }) => b));
        const { tambahan: _a, ...asalJumlah } = asal.jumlah;
        const { tambahan: _b, ...tambahJumlah } = tambah.jumlah;
        expect(tambahJumlah).toEqual(asalJumlah);
        expect(tambah.jumlah.tambahan - asal.jumlah.tambahan).toBeGreaterThanOrEqual(0);
      }),
      { numRuns },
    );
  });
});

import { bacaanTempatan, tambahHari } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { tetapanPinjaman } from "../konfig";
import { hariLewat, statusPinjaman, tarikhPulang } from "./tempoh";

const { hariMaks } = tetapanPinjaman;
const HARI = 24 * 3_600_000;
const pilihan = { numRuns: 100 };

// Zones with and without DST, plus half-hour DST (Lord Howe) and a southern-hemisphere zone.
const zonSah = fc.constantFrom(
  "Asia/Kuala_Lumpur",
  "UTC",
  "America/New_York",
  "Europe/London",
  "Australia/Lord_Howe",
  "Pacific/Auckland",
);
// Start dates: 2030-01-01 plus 0..1500 days, so many DST changes are reachable.
const mulaSah = fc.integer({ min: 0, max: 1500 }).map((n) => tambahHari("2030-01-01", n));
const hariSah = fc.integer({ min: 1, max: hariMaks });
// Offsets from the due instant, in ms: 60 days before to 90 days after.
const ofsetSah = fc.integer({ min: -60 * HARI, max: 90 * HARI });
const pulangSah = fc.option(ofsetSah, { nil: null });

function tamatDari(mula: string, hari: number, zon: string): number {
  const tamat = tarikhPulang(mula, hari, zon);
  if (tamat === null) throw new Error("tarikhPulang null untuk input sah");
  return tamat;
}

describe("tempoh: properties", () => {
  it("P1: every instant has exactly one status", () => {
    fc.assert(
      fc.property(zonSah, mulaSah, hariSah, ofsetSah, pulangSah, (zon, mula, hari, ofset, pulang) => {
        const tamat = tamatDari(mula, hari, zon);
        const pulangPada = pulang === null ? null : tamat + pulang;
        const sekarang = tamat + ofset;
        const sudahPulang = pulangPada !== null && pulangPada <= sekarang;
        const syarat = {
          dipulangkan: sudahPulang,
          lewat: !sudahPulang && sekarang >= tamat,
          dipinjam: !sudahPulang && sekarang < tamat,
        };
        const status = statusPinjaman({ tarikhPulang: tamat, dipulangkanPada: pulangPada }, sekarang);
        expect(Object.values(syarat).filter(Boolean)).toHaveLength(1);
        expect(syarat[status]).toBe(true);
      }),
      pilihan,
    );
  });

  it("P2: the due instant is 00:00 local and strictly after the loan start date", () => {
    fc.assert(
      fc.property(zonSah, mulaSah, hariSah, (zon, mula, hari) => {
        const tamat = tamatDari(mula, hari, zon);
        const bacaan = bacaanTempatan(zon, tamat);
        expect(bacaan.minitHari).toBe(0);
        expect(bacaan.tarikh).toBe(tambahHari(mula, hari + 1));
        expect(bacaan.tarikh > mula).toBe(true);
        // Later than the due instant of a 1-day loan that started the day before.
        expect(tamat).toBeGreaterThan(tamatDari(tambahHari(mula, -1), 1, zon));
      }),
      pilihan,
    );
  });

  it("P3: for an unreturned loan, dipinjam never follows lewat as time moves forward", () => {
    fc.assert(
      fc.property(
        zonSah,
        mulaSah,
        hariSah,
        fc.array(ofsetSah, { minLength: 2, maxLength: 12 }),
        (zon, mula, hari, ofsets) => {
          const pinjaman = { tarikhPulang: tamatDari(mula, hari, zon) };
          const urutan = [...ofsets]
            .sort((a, b) => a - b)
            .map((o) => statusPinjaman(pinjaman, pinjaman.tarikhPulang + o));
          const pangkat = { dipinjam: 0, lewat: 1, dipulangkan: 2 } as const;
          for (let i = 1; i < urutan.length; i++) {
            const sebelum = urutan[i - 1];
            const kini = urutan[i];
            if (sebelum === undefined || kini === undefined) throw new Error("urutan kosong");
            expect(kini).not.toBe("dipulangkan");
            expect(pangkat[kini]).toBeGreaterThanOrEqual(pangkat[sebelum]);
          }
        },
      ),
      pilihan,
    );
  });

  it("P4: days overdue is 0 if and only if the status is not lewat", () => {
    fc.assert(
      fc.property(zonSah, mulaSah, hariSah, ofsetSah, pulangSah, (zon, mula, hari, ofset, pulang) => {
        const tamat = tamatDari(mula, hari, zon);
        const pinjaman = { tarikhPulang: tamat, dipulangkanPada: pulang === null ? null : tamat + pulang };
        const sekarang = tamat + ofset;
        const lewat = hariLewat(pinjaman, sekarang, zon);
        expect(Number.isInteger(lewat)).toBe(true);
        expect(lewat === 0).toBe(statusPinjaman(pinjaman, sekarang) !== "lewat");
      }),
      pilihan,
    );
  });
});

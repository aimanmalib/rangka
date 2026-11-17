// Property P4. Validates R4 (zone, DST: no slot in a nonexistent local time, no overlap) and R5 (slots from opening hours).
// For all zones, dates, opening hours and slot lengths, every slot from janaSlot lies inside [buka, tutup] local, starts at
// buka + k·panjang, has the slot length, slots are sorted and pairwise non-overlapping, none starts or ends in a nonexistent
// local time, and a closed (null) weekday gives []. Also: on zones without DST nothing is dropped, and `boleh` follows now and days-ahead.

import { tambahHari, tarikhDiZon } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { arbTarikh, arbTetapanTempah, arbWaktuOperasi, arbZon } from "../ujian/penjana";
import { janaSlot } from "./slot";
import { bacaanTempatan, hariMingguTarikh, minitDariJam } from "./waktu";

const asas = new Date(Date.UTC(2020, 0, 1));

describe("P4 janaSlot", () => {
  it("returns well-formed, ordered, non-overlapping slots inside the opening hours", () => {
    fc.assert(
      fc.property(arbZon, arbTarikh, arbWaktuOperasi, arbTetapanTempah, (zon, tarikh, waktuOperasi, tetapan) => {
        const slot = janaSlot({
          tarikh,
          zon,
          waktuOperasi,
          panjangSlotMinit: tetapan.panjangSlotMinit,
          hariKeHadapan: tetapan.hariKeHadapan,
          sekarang: asas,
        });
        const waktu = waktuOperasi[hariMingguTarikh(tarikh)];

        if (waktu === null) {
          expect(slot).toEqual([]);
          return;
        }
        const buka = minitDariJam(waktu.buka);
        const tutup = minitDariJam(waktu.tutup);
        const panjang = tetapan.panjangSlotMinit;

        // Violations are collected and asserted once: thousands of expect() calls per run would make this slow.
        const salah: string[] = [];
        slot.forEach((s, i) => {
          const nama = `slot ${i} (${s.mulaMinit}–${s.tamatMinit})`;
          if (s.mulaMinit < buka) salah.push(`${nama} starts before buka`);
          if (s.tamatMinit > tutup) salah.push(`${nama} ends after tutup`);
          if ((s.mulaMinit - buka) % panjang !== 0) salah.push(`${nama} is off the buka + k·panjang grid`);
          if (s.tamatMinit - s.mulaMinit !== panjang) salah.push(`${nama} has the wrong local length`);
          if (s.tamat - s.mula !== panjang * 60_000) salah.push(`${nama} has the wrong real length`);
          // Both ends exist on the local clock exactly as stated (a nonexistent time would read differently).
          const a = bacaanTempatan(zon, s.mula);
          const b = bacaanTempatan(zon, s.tamat);
          if (a.tarikh !== tarikh || a.minitHari !== s.mulaMinit)
            salah.push(`${nama} start reads ${a.tarikh} ${a.minitHari}`);
          if (b.tarikh !== tarikh || b.minitHari !== s.tamatMinit)
            salah.push(`${nama} end reads ${b.tarikh} ${b.minitHari}`);
          const sebelum = slot[i - 1];
          if (sebelum !== undefined && !(s.mulaMinit > sebelum.mulaMinit && s.mula >= sebelum.tamat)) {
            salah.push(`${nama} is out of order or overlaps the previous slot`);
          }
        });
        expect(salah).toEqual([]);
      }),
      { numRuns: 100 },
    );
  }, 30_000);

  it("drops nothing in zones without DST: the count is whole slots between buka and tutup", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("Asia/Kuala_Lumpur", "UTC"),
        arbTarikh,
        arbWaktuOperasi,
        arbTetapanTempah,
        (zon, tarikh, waktuOperasi, tetapan) => {
          const slot = janaSlot({
            tarikh,
            zon,
            waktuOperasi,
            panjangSlotMinit: tetapan.panjangSlotMinit,
            hariKeHadapan: tetapan.hariKeHadapan,
            sekarang: asas,
          });
          const waktu = waktuOperasi[hariMingguTarikh(tarikh)];
          const jangka =
            waktu === null
              ? 0
              : Math.floor((minitDariJam(waktu.tutup) - minitDariJam(waktu.buka)) / tetapan.panjangSlotMinit);
          expect(slot).toHaveLength(jangka);
        },
      ),
      { numRuns: 150 },
    );
  }, 30_000);

  it("marks a slot bookable iff it starts after now and the date is within days-ahead in the zone", () => {
    fc.assert(
      fc.property(
        arbZon,
        arbTarikh,
        arbWaktuOperasi,
        arbTetapanTempah,
        fc.integer({ min: Date.UTC(2023, 0, 1), max: Date.UTC(2036, 0, 1) }),
        (zon, tarikh, waktuOperasi, tetapan, sekarangMs) => {
          const sekarang = new Date(sekarangMs);
          const had = tambahHari(tarikhDiZon(sekarang, zon), tetapan.hariKeHadapan);
          const slot = janaSlot({
            tarikh,
            zon,
            waktuOperasi,
            panjangSlotMinit: tetapan.panjangSlotMinit,
            hariKeHadapan: tetapan.hariKeHadapan,
            sekarang,
          });
          for (const s of slot) expect(s.boleh).toBe(s.mula > sekarangMs && tarikh <= had);
        },
      ),
      { numRuns: 150 },
    );
  }, 30_000);
});

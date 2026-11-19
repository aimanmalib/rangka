// Properties P1, P2, P3. Validates R4 (server-time windows, no zone), R6 (valid windows), R7 (check-in accepts only the valid set).
// P3: the window index equals an independent integer formula (BigInt division), is null iff before `mula`, never decreases, steps
// by exactly 1 at each window edge, and `bakiMs` closes the window. The module takes no zone: the tests show that the local
// wall-clock reading (Intl, per zone) jumps at a clock change while the index still steps by exactly one per window.
// P1, P2: the stored codes of one sesi are a Map window -> kod filled with `janaKod` and the neighbour rule `kodJiran`
// (as `pastikanKod` does). Acceptance = `tetingkapDiterima` x `padanKod`. Nothing here asserts a default setting.

import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { arbAcak, arbMula, arbSelang, arbSetelan, arbZon, peralihanJamUjian } from "../ujian/penjana";
import { janaKod, kodJiran, padanKod } from "./kod";
import { bakiMs, indeksTetingkap, mulaTetingkap, tetingkapDiterima } from "./tetingkap";

// The generators build and parse full settings per case; a loaded machine needs more than the default 5 s.
vi.setConfig({ testTimeout: 30_000 });

/** Independent oracle: BigInt division truncates, which equals floor for a non-negative difference. */
function indeksRujukan(mula: number, saat: number, sekarang: number): number | null {
  if (sekarang < mula) return null;
  return Number((BigInt(sekarang) - BigInt(mula)) / (BigInt(saat) * 1000n));
}

/** The wall-clock reading of an instant in a zone, as the UTC ms of the same digits (second resolution). */
function bacaanDinding(zon: string, instan: number): number {
  const bahagian = new Intl.DateTimeFormat("en-GB", {
    timeZone: zon,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(instan));
  const ambil = (jenis: string) => Number(bahagian.find((b) => b.type === jenis)?.value);
  return Date.UTC(ambil("year"), ambil("month") - 1, ambil("day"), ambil("hour"), ambil("minute"), ambil("second"));
}

const arbSetelanMulaSelang = arbSetelan.chain((s) =>
  fc.tuple(arbMula, arbSelang(s.saatPutaran)).map(([mula, selang]) => ({ s, mula, selang })),
);

describe("P3 tetingkap", () => {
  it("the index is null iff before mula, otherwise the integer formula; the window brackets the instant", () => {
    fc.assert(
      fc.property(arbSetelanMulaSelang, ({ s, mula, selang }) => {
        const sekarang = mula + selang;
        const n = indeksTetingkap(mula, s.saatPutaran, sekarang);
        expect(n === null).toBe(sekarang < mula);
        expect(n).toBe(indeksRujukan(mula, s.saatPutaran, sekarang));
        if (n === null) {
          expect(bakiMs(mula, s.saatPutaran, sekarang)).toBeNull();
          return;
        }
        const panjang = s.saatPutaran * 1000;
        const baki = bakiMs(mula, s.saatPutaran, sekarang) as number;
        expect(n).toBeGreaterThanOrEqual(0);
        expect(mulaTetingkap(mula, s.saatPutaran, n)).toBeLessThanOrEqual(sekarang);
        expect(sekarang).toBeLessThan(mulaTetingkap(mula, s.saatPutaran, n + 1));
        expect(baki).toBeGreaterThan(0);
        expect(baki).toBeLessThanOrEqual(panjang);
        expect(sekarang + baki).toBe(mulaTetingkap(mula, s.saatPutaran, n + 1));
      }),
    );
  });

  it("the index never decreases with time (null counts as before every index)", () => {
    fc.assert(
      fc.property(
        arbSetelan.chain((s) =>
          fc.tuple(arbMula, arbSelang(s.saatPutaran), arbSelang(s.saatPutaran)).map(([mula, a, b]) => ({
            s,
            mula,
            awal: Math.min(a, b),
            lewat: Math.max(a, b),
          })),
        ),
        ({ s, mula, awal, lewat }) => {
          const a = indeksTetingkap(mula, s.saatPutaran, mula + awal);
          const b = indeksTetingkap(mula, s.saatPutaran, mula + lewat);
          expect(a ?? Number.NEGATIVE_INFINITY).toBeLessThanOrEqual(b ?? Number.NEGATIVE_INFINITY);
        },
      ),
    );
  });

  it("the index rises by exactly 1 from one ms before a window edge to the edge", () => {
    fc.assert(
      fc.property(arbSetelan, arbMula, fc.integer({ min: 1, max: 50 }), (s, mula, k) => {
        const pinggir = mulaTetingkap(mula, s.saatPutaran, k);
        expect(indeksTetingkap(mula, s.saatPutaran, pinggir - 1)).toBe(k - 1);
        expect(indeksTetingkap(mula, s.saatPutaran, pinggir)).toBe(k);
        expect(bakiMs(mula, s.saatPutaran, pinggir)).toBe(s.saatPutaran * 1000);
        expect(bakiMs(mula, s.saatPutaran, pinggir - 1)).toBe(1);
      }),
    );
  });

  // The module takes no zone. For a window range that crosses a real clock change the wall clock jumps, the index does not.
  it("across a clock change the wall-clock reading jumps but the index steps by exactly one per window", () => {
    for (const p of peralihanJamUjian) {
      // Sanity: the listed instant is a real clock change of that zone (the wall clock does not advance by 1 s there).
      expect(bacaanDinding(p.zon, p.instan) - bacaanDinding(p.zon, p.instan - 1000)).not.toBe(1000);
    }
    fc.assert(
      fc.property(
        fc.constantFrom(...peralihanJamUjian),
        arbSetelan,
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 0, max: 599 }),
        (p, s, kembali, saatTambah) => {
          const panjang = s.saatPutaran * 1000;
          // mula is a whole second and less than one window before the `kembali`-th edge before the change, so the
          // sweep below reaches the change.
          const mula = p.instan - kembali * panjang - ((saatTambah * 1000) % panjang);
          let lompatan = 0;
          for (let j = 0; j <= kembali + 2; j++) {
            const pinggir = mulaTetingkap(mula, s.saatPutaran, j);
            expect(indeksTetingkap(mula, s.saatPutaran, pinggir)).toBe(j);
            expect(indeksTetingkap(mula, s.saatPutaran, pinggir)).toBe(indeksRujukan(mula, s.saatPutaran, pinggir));
            const jarakDinding = bacaanDinding(p.zon, pinggir + panjang) - bacaanDinding(p.zon, pinggir);
            if (jarakDinding !== panjang) lompatan++;
          }
          // The change lies inside the swept range, so at least one window shows a wall-clock jump of its own.
          expect(lompatan).toBeGreaterThanOrEqual(1);
        },
      ),
    );
  });

  it("the index is the same for every zone of the organisation and every instant, zone only changes the display", () => {
    fc.assert(
      fc.property(arbZon, arbSetelan, arbMula, fc.integer({ min: 0, max: 8 }), (zon, s, mula, k) => {
        const panjang = s.saatPutaran * 1000;
        const mulaSaat = mula - (mula % 1000);
        const pinggir = mulaSaat + k * panjang;
        // The zone only affects how the instant is read; the index is the formula whatever the local clock did.
        expect(Number.isNaN(bacaanDinding(zon, pinggir))).toBe(false);
        expect(indeksTetingkap(mulaSaat, s.saatPutaran, pinggir)).toBe(k);
        expect(indeksTetingkap(mulaSaat, s.saatPutaran, pinggir + panjang)).toBe(k + 1);
        expect(indeksTetingkap(mulaSaat, s.saatPutaran, pinggir + panjang - 1)).toBe(k);
      }),
    );
  });
});

/** Stored codes of windows 0..n (created in order), and window n+1 too when `denganDepan` (an early creation). */
function binaPeta(panjangKod: number, n: number, denganDepan: boolean, benih: { baru(): (m: number) => number }) {
  const acak = benih.baru();
  const peta = new Map<number, string>();
  const hingga = denganDepan ? n + 1 : n;
  for (let w = 0; w <= hingga; w++) peta.set(w, janaKod(panjangKod, acak, kodJiran(peta, w)));
  return peta;
}

const arbKes = arbSetelan.chain((s) =>
  fc
    .record({
      mula: arbMula,
      selang: arbSelang(s.saatPutaran).filter((x) => x >= 0),
      benih: arbAcak,
      denganDepan: fc.boolean(),
    })
    .map((r) => ({ s, ...r })),
);

function diterima(peta: ReadonlyMap<number, string>, taip: string, n: number, grace: 0 | 1): boolean {
  return tetingkapDiterima(n, grace).some((w) => {
    const simpan = peta.get(w);
    return simpan !== undefined && padanKod(taip, simpan);
  });
}

describe("P1 window outside the valid set", () => {
  it("windows older than n - grace or newer than n are not in the valid list, and their kod is refused unless it equals an accepted kod", () => {
    fc.assert(
      fc.property(arbKes, ({ s, mula, selang, benih, denganDepan }) => {
        const n = indeksTetingkap(mula, s.saatPutaran, mula + selang) as number;
        const peta = binaPeta(s.panjangKod, n, denganDepan, benih);
        const sah = tetingkapDiterima(n, s.grace);
        for (const [w, kod] of peta) {
          const dalam = sah.includes(w);
          // The list: only n, and n - 1 under grace.
          expect(dalam).toBe(w === n || (s.grace === 1 && w === n - 1));
          if (w < n - s.grace || w > n) expect(dalam).toBe(false);
          const akanTerima = diterima(peta, kod, n, s.grace);
          if (dalam) {
            expect(akanTerima).toBe(true);
          } else {
            // Outside the list a kod can only pass by being equal to the kod of an accepted window.
            const sama = sah.some((a) => peta.get(a) === kod);
            expect(akanTerima).toBe(sama);
          }
        }
        // Adjacent windows never share a kod, so n + 1 and (with grace 0) n - 1 can never pass.
        if (denganDepan)
          expect(diterima(peta, peta.get(n + 1) as string, n, s.grace)).toBe(
            s.grace === 1 && n >= 1 && peta.get(n + 1) === peta.get(n - 1),
          );
        if (s.grace === 0 && n >= 1) expect(diterima(peta, peta.get(n - 1) as string, n, 0)).toBe(false);
      }),
    );
  });
});

describe("P2 current and grace window", () => {
  it("the kod of window n is accepted; the kod of n - 1 is accepted iff grace is 1 and n >= 1", () => {
    fc.assert(
      fc.property(arbKes, ({ s, mula, selang, benih, denganDepan }) => {
        const n = indeksTetingkap(mula, s.saatPutaran, mula + selang) as number;
        const peta = binaPeta(s.panjangKod, n, denganDepan, benih);
        expect(diterima(peta, peta.get(n) as string, n, s.grace)).toBe(true);
        if (n >= 1) {
          // Adjacent codes differ, so grace alone decides whether the previous kod passes.
          expect(peta.get(n - 1)).not.toBe(peta.get(n));
          expect(diterima(peta, peta.get(n - 1) as string, n, s.grace)).toBe(s.grace === 1);
          expect(diterima(peta, peta.get(n - 1) as string, n, 0)).toBe(false);
          expect(diterima(peta, peta.get(n - 1) as string, n, 1)).toBe(true);
        } else {
          expect(tetingkapDiterima(n, s.grace)).toEqual([0]);
        }
      }),
    );
  });
});

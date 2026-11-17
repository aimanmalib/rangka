// Property of the selection helper (R8): whatever sequence of taps a user makes, the selection after every tap is
// one contiguous run of free, back-to-back slots in a single column (or none).

import fc from "fast-check";
import { describe, it } from "vitest";
import { ketuk, type Pilihan, type SlotPilih } from "./pilihan";

interface Dunia {
  /** Free flags per column, one per row. */
  bebas: boolean[][];
  /** `jurang[i]` true: row i starts later than row i-1 ends. */
  jurang: boolean[];
  /** Taps as (column, row) with both reduced to valid indexes. */
  ketukan: [number, number][];
}

const arbDunia: fc.Arbitrary<Dunia> = fc
  .record({ lajur: fc.integer({ min: 1, max: 3 }), baris: fc.integer({ min: 1, max: 12 }) })
  .chain(({ lajur, baris }) =>
    fc.record({
      bebas: fc.array(fc.array(fc.boolean(), { minLength: baris, maxLength: baris }), {
        minLength: lajur,
        maxLength: lajur,
      }),
      jurang: fc.array(fc.boolean(), { minLength: baris, maxLength: baris }),
      ketukan: fc.array(fc.tuple(fc.integer({ min: 0, max: lajur - 1 }), fc.integer({ min: 0, max: baris - 1 })), {
        maxLength: 30,
      }),
    }),
  );

function bina(jurang: readonly boolean[]): SlotPilih[] {
  let minit = 0;
  return jurang.map((ada, i) => {
    if (ada && i > 0) minit += 7;
    const s = { mula: minit * 60_000, tamat: (minit + 30) * 60_000, mulaMinit: minit, tamatMinit: minit + 30 };
    minit += 30;
    return { ...s, masa: "", masaTamat: "" };
  });
}

describe("property: selection is a contiguous run of free slots in one column", () => {
  it("holds after every tap of any sequence", () => {
    fc.assert(
      fc.property(arbDunia, ({ bebas, jurang, ketukan }) => {
        const slot = bina(jurang);
        const semak = (id: string, i: number) => bebas[Number(id)]?.[i] === true;
        let semasa: Pilihan | null = null;
        for (const [lajur, baris] of ketukan) {
          semasa = ketuk(semasa, String(lajur), baris, slot, semak);
          if (semasa === null) continue;
          const sel = semasa;
          if (!(sel.dari <= sel.hingga && sel.dari >= 0 && sel.hingga < slot.length)) return false;
          for (let i = sel.dari; i <= sel.hingga; i++) {
            if (!semak(sel.sumberId, i)) return false;
            const atas = slot[i - 1];
            if (i > sel.dari && atas?.tamat !== slot[i]?.mula) return false;
          }
        }
        return true;
      }),
      { numRuns: 300 },
    );
  });

  it("a tap on a free slot never leaves the tapped slot outside the selection", () => {
    fc.assert(
      fc.property(arbDunia, ({ bebas, jurang, ketukan }) => {
        const slot = bina(jurang);
        const semak = (id: string, i: number) => bebas[Number(id)]?.[i] === true;
        let semasa: Pilihan | null = null;
        for (const [lajur, baris] of ketukan) {
          const id = String(lajur);
          const sebelum: Pilihan | null = semasa;
          semasa = ketuk(sebelum, id, baris, slot, semak);
          const hanyaSatuDipilih =
            sebelum !== null && sebelum.sumberId === id && sebelum.dari === sebelum.hingga && sebelum.dari === baris;
          // Outside the "tap the only selected slot to clear it" case, a free slot ends up selected.
          if (semak(id, baris) && !hanyaSatuDipilih) {
            if (semasa === null || semasa.sumberId !== id || baris < semasa.dari || baris > semasa.hingga) return false;
          }
        }
        return true;
      }),
      { numRuns: 300 },
    );
  });
});

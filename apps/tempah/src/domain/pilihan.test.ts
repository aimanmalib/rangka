// Unit tests of the selection rules (R8): start, extend, reset, clear, and what the selection says about a cell.
// Slots are built here (30 minutes from 08:00 in this file); no setting or seed value is involved.

import { describe, expect, it } from "vitest";
import {
  dalamPilihan,
  julatPilihan,
  keadaanPilihan,
  ketuk,
  type Pilihan,
  rentasBebas,
  type SemakBebas,
  type SlotPilih,
} from "./pilihan";

const LEBAR = 30;
const MULA0 = 8 * 60;
const pad = (n: number) => String(n).padStart(2, "0");
const label = (minit: number) => `${pad(Math.floor(minit / 60))}:${pad(minit % 60)}`;

/** `n` back-to-back slots; `jurang` lists row indexes that start one slot later than the row above ends. */
function buatSlot(n: number, jurang: readonly number[] = []): SlotPilih[] {
  let minit = MULA0;
  return Array.from({ length: n }, (_, i) => {
    if (jurang.includes(i)) minit += LEBAR;
    const slot: SlotPilih = {
      mula: minit * 60_000,
      tamat: (minit + LEBAR) * 60_000,
      mulaMinit: minit,
      tamatMinit: minit + LEBAR,
      masa: label(minit),
      masaTamat: label(minit + LEBAR),
    };
    minit += LEBAR;
    return slot;
  });
}

/** Free everywhere except the (sumber, row) pairs listed. */
function kecuali(...diambil: [string, number][]): SemakBebas {
  return (sumberId, indeks) => !diambil.some(([s, i]) => s === sumberId && i === indeks);
}

const slot = buatSlot(8);
const semua = kecuali();
const p = (sumberId: string, dari: number, hingga = dari): Pilihan => ({ sumberId, dari, hingga });

describe("ketuk", () => {
  it("starts a selection on the first tap", () => {
    expect(ketuk(null, "a", 2, slot, semua)).toEqual(p("a", 2));
  });

  it("extends down and up in the same column", () => {
    expect(ketuk(p("a", 2), "a", 4, slot, semua)).toEqual(p("a", 2, 4));
    expect(ketuk(p("a", 4), "a", 1, slot, semua)).toEqual(p("a", 1, 4));
    expect(ketuk(p("a", 2, 3), "a", 4, slot, semua)).toEqual(p("a", 2, 4));
  });

  it("starts again on the tapped slot when another column is tapped", () => {
    expect(ketuk(p("a", 2, 3), "b", 5, slot, semua)).toEqual(p("b", 5));
  });

  it("starts again when a taken slot lies between the selection and the tap", () => {
    expect(ketuk(p("a", 1), "a", 4, slot, kecuali(["a", 3]))).toEqual(p("a", 4));
  });

  it("starts again when the slots are not back to back in time (a clock change dropped one)", () => {
    const sela = buatSlot(6, [3]);
    expect(rentasBebas(sela, semua, "a", 2, 3)).toBe(false);
    expect(ketuk(p("a", 2), "a", 4, sela, semua)).toEqual(p("a", 4));
    expect(ketuk(p("a", 0), "a", 2, sela, semua)).toEqual(p("a", 0, 2));
  });

  it("clears when the only selected slot is tapped", () => {
    expect(ketuk(p("a", 2), "a", 2, slot, semua)).toBeNull();
  });

  it("starts again from a slot tapped inside a longer selection", () => {
    expect(ketuk(p("a", 1, 4), "a", 3, slot, semua)).toEqual(p("a", 3));
    expect(ketuk(p("a", 1, 4), "a", 1, slot, semua)).toEqual(p("a", 1));
  });

  it("gives no selection for a taken slot or a row that does not exist", () => {
    expect(ketuk(p("a", 1), "a", 2, slot, kecuali(["a", 2]))).toBeNull();
    expect(ketuk(null, "a", 99, slot, semua)).toBeNull();
    expect(ketuk(null, "a", -1, slot, semua)).toBeNull();
  });

  it("does not extend a selection that has become stale (its slots are taken now)", () => {
    expect(ketuk(p("a", 2, 3), "a", 4, slot, kecuali(["a", 3]))).toEqual(p("a", 4));
  });
});

describe("rentasBebas", () => {
  it("rejects empty, reversed and out-of-range runs", () => {
    expect(rentasBebas(slot, semua, "a", 3, 2)).toBe(false);
    expect(rentasBebas(slot, semua, "a", -1, 2)).toBe(false);
    expect(rentasBebas(slot, semua, "a", 0, slot.length)).toBe(false);
    expect(rentasBebas(slot, semua, "a", 0, slot.length - 1)).toBe(true);
  });
});

describe("dalamPilihan and keadaanPilihan", () => {
  const pil = p("a", 2, 3);

  it("knows which cells are inside", () => {
    expect(dalamPilihan(pil, "a", 2)).toBe(true);
    expect(dalamPilihan(pil, "a", 3)).toBe(true);
    expect(dalamPilihan(pil, "a", 4)).toBe(false);
    expect(dalamPilihan(pil, "b", 2)).toBe(false);
    expect(dalamPilihan(null, "a", 2)).toBe(false);
  });

  it("is null outside, terpilih inside while free", () => {
    expect(keadaanPilihan(pil, "a", 1, slot, semua, null)).toBeNull();
    expect(keadaanPilihan(pil, "a", 2, slot, semua, null)).toBe("terpilih");
  });

  it("is konflik for a selected slot that is taken now", () => {
    expect(keadaanPilihan(pil, "a", 3, slot, kecuali(["a", 3]), null)).toBe("konflik");
    expect(keadaanPilihan(pil, "a", 2, slot, kecuali(["a", 3]), null)).toBe("terpilih");
  });

  it("is konflik for selected slots that overlap the clash the service named, and only those", () => {
    const lawan = { mula: slot[3]?.mula ?? 0, tamat: slot[3]?.tamat ?? 0 };
    expect(keadaanPilihan(pil, "a", 3, slot, semua, lawan)).toBe("konflik");
    expect(keadaanPilihan(pil, "a", 2, slot, semua, lawan)).toBe("terpilih"); // back to back: no overlap
    expect(keadaanPilihan(pil, "a", 4, slot, semua, lawan)).toBeNull();
  });
});

describe("julatPilihan", () => {
  it("takes the minutes and labels from the first and last row", () => {
    const j = julatPilihan(p("a", 1, 3), slot);
    expect(j).toEqual({
      mulaMinit: slot[1]?.mulaMinit,
      tamatMinit: slot[3]?.tamatMinit,
      mula: slot[1]?.mula,
      tamat: slot[3]?.tamat,
      masaMula: slot[1]?.masa,
      masaTamat: slot[3]?.masaTamat,
      bilSlot: 3,
    });
    expect(j?.tamatMinit).toBe((j?.mulaMinit ?? 0) + 3 * LEBAR);
  });

  it("is null when a row no longer exists", () => {
    expect(julatPilihan(p("a", 6, 9), slot)).toBeNull();
  });
});

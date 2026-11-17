// P13 (design.md): for all roles, actions and ownership flags, `boleh` allows an action iff the R10 table says so.
// Validates R10. The oracle below is written out from the R10 table of requirements.md and does NOT import `matriks`.

import { peranan as semuaPeranan } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { StatusTempahan } from "../db/skema";
import { boleh, bolehUbahStatus, kebenaran, matriks, type TindakanTempah, tindakanTempah } from "./izin";
import { peralihanSah } from "./status";

type Peranan = (typeof semuaPeranan)[number];

/** R10, row by row: the roles that may do each action. */
const jangkaan: Readonly<Record<TindakanTempah, readonly Peranan[]>> = {
  lihatGrid: ["pentadbir", "staf", "pengguna"], // View the day grid
  buatTempahan: ["pentadbir", "staf"], // Make a tempahan
  batalSendiri: ["pentadbir", "staf"], // Cancel own tempahan (and only when it is the user's own)
  urusSemua: ["pentadbir"], // Cancel or approve or reject any tempahan
  lihatNama: ["pentadbir", "staf"], // See the booker's name
  urusTetapan: ["pentadbir"], // Edit sumber and Tempah settings
  lihatLaporan: ["pentadbir"], // View the report
};

const semuaStatus: readonly StatusTempahan[] = ["menunggu", "diluluskan", "ditolak", "dibatalkan"];

function jangka(p: Peranan, t: TindakanTempah, pemilik: boolean): boolean {
  if (!jangkaan[t].includes(p)) return false;
  return t === "batalSendiri" ? pemilik : true;
}

describe("P13 boleh equals the R10 table", () => {
  it("for every role, action and ownership flag", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...semuaPeranan),
        fc.constantFrom(...tindakanTempah),
        fc.boolean(),
        (p, t, pemilik) => {
          expect(boleh(p, t, { pemilik })).toBe(jangka(p, t, pemilik));
        },
      ),
      { numRuns: 200 },
    );
  });

  it("ownership changes nothing except for cancelling own tempahan", () => {
    fc.assert(
      fc.property(fc.constantFrom(...semuaPeranan), fc.constantFrom(...tindakanTempah), (p, t) => {
        if (t === "batalSendiri") return;
        expect(boleh(p, t, { pemilik: true })).toBe(boleh(p, t, { pemilik: false }));
        expect(boleh(p, t)).toBe(boleh(p, t, { pemilik: true }));
      }),
      { numRuns: 100 },
    );
  });

  it("an unknown role is refused every action", () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.string(), fc.constantFrom("admin", "Pentadbir", "toString", "__proto__", "constructor", "")),
        fc.constantFrom(...tindakanTempah),
        fc.boolean(),
        (p, t, pemilik) => {
          fc.pre(!(semuaPeranan as readonly string[]).includes(p));
          expect(boleh(p, t, { pemilik })).toBe(false);
          expect(bolehUbahStatus(p, "dibatalkan", { pemilik })).toBe(false);
        },
      ),
      { numRuns: 100 },
    );
    expect(boleh(null, "lihatGrid")).toBe(false);
    expect(boleh(undefined, "lihatGrid")).toBe(false);
  });

  it("bolehUbahStatus: pentadbir every status, staf only cancelling their own, pengguna nothing", () => {
    fc.assert(
      fc.property(fc.constantFrom(...semuaPeranan), fc.constantFrom(...semuaStatus), fc.boolean(), (p, ke, pemilik) => {
        const jangkaan2 = p === "pentadbir" || (p === "staf" && ke === "dibatalkan" && pemilik);
        expect(bolehUbahStatus(p, ke, { pemilik })).toBe(jangkaan2);
      }),
      { numRuns: 100 },
    );
  });

  it("the matrix has a row for every role and a cell for every action", () => {
    expect(Object.keys(matriks).sort()).toEqual([...semuaPeranan].sort());
    for (const p of semuaPeranan) expect(Object.keys(matriks[p]).sort()).toEqual([...tindakanTempah].sort());
  });

  it("kebenaran agrees with boleh for every role", () => {
    for (const p of semuaPeranan) {
      expect(kebenaran(p)).toEqual({
        lihatNama: boleh(p, "lihatNama"),
        buatTempahan: boleh(p, "buatTempahan"),
        batalSendiri: boleh(p, "batalSendiri", { pemilik: true }),
        urusSemua: boleh(p, "urusSemua"),
        urusTetapan: boleh(p, "urusTetapan"),
        lihatLaporan: boleh(p, "lihatLaporan"),
      });
    }
  });
});

describe("R10 rows, one example each", () => {
  it("View the day grid: everyone", () => {
    for (const p of semuaPeranan) expect(boleh(p, "lihatGrid")).toBe(true);
  });
  it("Make a tempahan: pentadbir and staf, not pengguna", () => {
    expect(boleh("pentadbir", "buatTempahan")).toBe(true);
    expect(boleh("staf", "buatTempahan")).toBe(true);
    expect(boleh("pengguna", "buatTempahan")).toBe(false);
  });
  it("Cancel own tempahan: pentadbir and staf, and only their own", () => {
    expect(boleh("staf", "batalSendiri", { pemilik: true })).toBe(true);
    expect(boleh("staf", "batalSendiri", { pemilik: false })).toBe(false);
    expect(boleh("staf", "batalSendiri")).toBe(false);
    expect(boleh("pentadbir", "batalSendiri", { pemilik: true })).toBe(true);
    expect(boleh("pengguna", "batalSendiri", { pemilik: true })).toBe(false);
  });
  it("Cancel, approve or reject any: pentadbir only", () => {
    expect(boleh("pentadbir", "urusSemua")).toBe(true);
    expect(boleh("staf", "urusSemua")).toBe(false);
    expect(boleh("pengguna", "urusSemua")).toBe(false);
  });
  it("See the booker's name: pentadbir and staf", () => {
    expect(boleh("pentadbir", "lihatNama")).toBe(true);
    expect(boleh("staf", "lihatNama")).toBe(true);
    expect(boleh("pengguna", "lihatNama")).toBe(false);
  });
  it("Edit sumber and settings, view the report: pentadbir only", () => {
    for (const t of ["urusTetapan", "lihatLaporan"] as const) {
      expect(boleh("pentadbir", t)).toBe(true);
      expect(boleh("staf", t)).toBe(false);
      expect(boleh("pengguna", t)).toBe(false);
    }
  });
  it("a pentadbir may take every legal edge", () => {
    for (const lama of semuaStatus)
      for (const baru of semuaStatus)
        if (peralihanSah(lama, baru)) expect(bolehUbahStatus("pentadbir", baru)).toBe(true);
  });
});

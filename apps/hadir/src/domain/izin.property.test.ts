// Validates P15 (domain half), R10: for all roles, actions and `pemilik` flags, `boleh` allows an action iff the R10 table
// says so. The oracle below is a literal copy of the R10 table of the requirements and does not import `matriks`.
// Generators: fc.constantFrom(peranan), fc.constantFrom(tindakanHadir), fc.boolean().

import { peranan } from "@rangka/teras";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { boleh, bolehSebahagian, kebenaran, tindakanHadir } from "./izin";

/** What R10 grants, as the words of the requirement: "any" (any sesi), "own" (a sesi the user opened) or "no". */
const ORAKEL: Record<string, Record<string, "any" | "own" | "no">> = {
  pentadbir: {
    bukaSesi: "any",
    tutupSesi: "any",
    paparKod: "any",
    daftarMasuk: "any",
    lihatSenarai: "any",
    tandaManual: "any",
    lihatSendiri: "any",
    urusTetapan: "any",
    lihatLaporan: "any",
  },
  staf: {
    bukaSesi: "any",
    tutupSesi: "own",
    paparKod: "own",
    daftarMasuk: "any",
    lihatSenarai: "any",
    tandaManual: "own",
    lihatSendiri: "any",
    urusTetapan: "no",
    lihatLaporan: "no",
  },
  pengguna: {
    bukaSesi: "no",
    tutupSesi: "no",
    paparKod: "no",
    daftarMasuk: "any",
    lihatSenarai: "no",
    tandaManual: "no",
    lihatSendiri: "any",
    urusTetapan: "no",
    lihatLaporan: "no",
  },
};

const arbPeranan = fc.constantFrom(...peranan);
const arbTindakan = fc.constantFrom(...tindakanHadir);

function jangka(p: string, t: string, pemilik: boolean): boolean {
  const sel = ORAKEL[p]?.[t];
  return sel === "any" || (sel === "own" && pemilik);
}

describe("P15 domain: boleh follows the R10 table", () => {
  it("boleh equals the oracle for every role, action and pemilik flag", () => {
    fc.assert(
      fc.property(arbPeranan, arbTindakan, fc.boolean(), (p, t, pemilik) => {
        expect(boleh(p, t, { pemilik })).toBe(jangka(p, t, pemilik));
      }),
    );
  });

  it('without a context only an "any" cell is allowed', () => {
    fc.assert(
      fc.property(arbPeranan, arbTindakan, (p, t) => {
        expect(boleh(p, t)).toBe(jangka(p, t, false));
      }),
    );
  });

  it('bolehSebahagian is true iff the oracle cell is not "no", and equals boleh with pemilik true', () => {
    fc.assert(
      fc.property(arbPeranan, arbTindakan, (p, t) => {
        expect(bolehSebahagian(p, t)).toBe(ORAKEL[p]?.[t] !== "no");
        expect(bolehSebahagian(p, t)).toBe(boleh(p, t, { pemilik: true }));
      }),
    );
  });

  it("any string that is not a role is refused everywhere", () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => !(peranan as readonly string[]).includes(s)),
        arbTindakan,
        fc.boolean(),
        (p, t, pemilik) => {
          expect(boleh(p, t, { pemilik })).toBe(false);
          expect(bolehSebahagian(p, t)).toBe(false);
        },
      ),
    );
  });

  it("kebenaran agrees with the oracle", () => {
    fc.assert(
      fc.property(arbPeranan, (p) => {
        const k = kebenaran(p);
        expect(k.bukaSesi).toBe(jangka(p, "bukaSesi", false));
        expect(k.lihatSenarai).toBe(jangka(p, "lihatSenarai", false));
        expect(k.urusTetapan).toBe(jangka(p, "urusTetapan", false));
        expect(k.lihatLaporan).toBe(jangka(p, "lihatLaporan", false));
        expect(k.tutupSesi).toBe(jangka(p, "tutupSesi", true));
        expect(k.paparKod).toBe(jangka(p, "paparKod", true));
        expect(k.tandaManual).toBe(jangka(p, "tandaManual", true));
      }),
    );
  });
});

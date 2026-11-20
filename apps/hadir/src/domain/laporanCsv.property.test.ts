// P17 (Hadir rows), validates R13: for all titles and names, no cell of any of the three row kinds starts with `=`, `+`,
// `-` or `@`, and parsing the CSV returns the title and the name in their guarded form. Generators: `fc.string` plus
// variants that start with a formula character.

import { parse } from "csv-parse/sync";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sesiContoh, teksContoh } from "../ujian/bantuLaporanCsv";
import { csvLaporanHadir, type DataEksport } from "./laporanCsv";

const PERMULAAN = ["=", "+", "-", "@", "\t"] as const;

/** Text as a title or a name could be typed: anything, or something that starts like a formula. */
const arbTeks = fc.oneof(
  fc.string({ maxLength: 40 }),
  fc.tuple(fc.constantFrom(...PERMULAAN), fc.string({ maxLength: 40 })).map(([a, b]) => a + b),
);

/** The guarded form of a cell text (OWASP): a leading quote when it could run as a formula. */
const berpagar = (t: string): string => (/^[=+\-@\t\r]/.test(t) ? `'${t}` : t);

const baca = (data: DataEksport): string[][] => parse(csvLaporanHadir(data, teksContoh()), { bom: true });

describe("P17 CSV rows of the attendance report", () => {
  it("sesi rows: no cell starts with a formula character and the title round-trips", () => {
    fc.assert(
      fc.property(arbTeks, (tajuk) => {
        const r = baca({ baris: "sesi", rows: [sesiContoh({ tajuk })] });
        expect(r[1]?.[3]).toBe(berpagar(tajuk));
        for (const baris of r) for (const sel of baris) expect(sel).not.toMatch(/^[=+\-@]/);
      }),
    );
  });

  it("orang rows: the name round-trips", () => {
    fc.assert(
      fc.property(arbTeks, (nama) => {
        const orang = {
          penggunaId: "u",
          nama,
          dijangka: 1,
          hadir: 1,
          lewat: 0,
          hadirJumlah: 1,
          peratus: 100,
          belumMuktamad: 0,
        };
        const r = baca({ baris: "orang", rows: [orang] });
        expect(r[1]?.[0]).toBe(berpagar(nama));
        for (const baris of r) for (const sel of baris) expect(sel).not.toMatch(/^[=+\-@]/);
      }),
    );
  });

  it("kehadiran rows: the title and the name round-trip", () => {
    fc.assert(
      fc.property(arbTeks, arbTeks, (tajuk, nama) => {
        const baris = {
          sesiId: "s1",
          mula: sesiContoh().mula,
          tajuk,
          jenis: "kelas",
          muktamad: true,
          penggunaId: "u",
          nama,
          status: "hadir" as const,
          pada: sesiContoh().mula,
          dijangka: true,
          manual: false,
        };
        const r = baca({ baris: "kehadiran", rows: [baris] });
        expect(r[1]?.[2]).toBe(berpagar(tajuk));
        expect(r[1]?.[4]).toBe(berpagar(nama));
        for (const b of r) for (const sel of b) expect(sel).not.toMatch(/^[=+\-@]/);
      }),
    );
  });
});

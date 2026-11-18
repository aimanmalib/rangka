// P14 (design.md): for all strings, a CSV cell never starts with `=`, `+`, `-`, `@`, tab or CR, keeps the original text,
// and a whole document round-trips through a CSV parser. Validates R13 (CSV formula guard).

import { parse } from "csv-parse/sync";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { janaCsv, type NilaiSel, selCsv } from "./csv";

const PERMULAAN = ["=", "+", "-", "@", "\t", "\r"] as const;
const numRuns = 200;

/** Strings built from the characters that matter to CSV and to spreadsheets, so hits are frequent. */
const arbBerisiko = fc
  .array(fc.constantFrom("a", "B", " ", ",", '"', "\n", "\r", "\t", "=", "+", "-", "@", "é", "华", "'"), {
    maxLength: 12,
  })
  .map((c) => c.join(""));

/** Every kind of string: free text, risky characters, and each dangerous prefix in front of free text. */
const arbTeksRingan = fc.oneof(
  fc.string(),
  arbBerisiko,
  fc.tuple(fc.constantFrom(...PERMULAAN), fc.string()).map(([p, s]) => p + s),
  fc.tuple(fc.constantFrom(...PERMULAAN), arbBerisiko).map(([p, s]) => p + s),
);
const arbTeks = fc.oneof(arbTeksRingan, fc.string({ unit: "grapheme" }));

const arbSel: fc.Arbitrary<NilaiSel> = fc.oneof(
  { weight: 6, arbitrary: arbTeksRingan },
  { weight: 1, arbitrary: fc.constant(null) },
  { weight: 1, arbitrary: fc.integer() },
  { weight: 1, arbitrary: fc.double({ noNaN: true, noDefaultInfinity: true }) },
);

const diguna = (s: string): boolean => (PERMULAAN as readonly string[]).includes(s.charAt(0));

/** The cell text with the optional surrounding quote removed and doubled quotes undone. */
function bukaPetikan(sel: string): string {
  return sel.length >= 2 && sel.startsWith('"') && sel.endsWith('"') ? sel.slice(1, -1).replaceAll('""', '"') : sel;
}

function jangkaan(nilai: NilaiSel): string {
  if (nilai === null) return "";
  if (typeof nilai === "number") return String(nilai);
  return diguna(nilai) ? `'${nilai}` : nilai;
}

describe("P14: CSV cell guard", () => {
  it("never starts a text cell with a formula character, and keeps the original text", () => {
    fc.assert(
      fc.property(arbTeks, (teks) => {
        const isi = bukaPetikan(selCsv(teks));
        const sepatutnya = diguna(teks) ? `'${teks}` : teks;
        // Cheap checks on the hot path; `expect` only runs to print a failure.
        if (diguna(isi) || isi !== sepatutnya || !isi.includes(teks)) {
          expect({ berbahaya: diguna(isi), isi, ada: isi.includes(teks) }).toEqual({
            berbahaya: false,
            isi: sepatutnya,
            ada: true,
          });
        }
      }),
      { numRuns },
    );
  });

  it("writes a number as plain decimal text", () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true, noDefaultInfinity: true }), (n) => {
        expect(selCsv(n)).toBe(String(n));
      }),
      { numRuns },
    );
  });

  it("round-trips a whole document through a CSV parser", () => {
    const arbDokumen = fc.integer({ min: 2, max: 4 }).chain((lebar) => {
      const baris = fc.array(arbSel, { minLength: lebar, maxLength: lebar });
      return fc.tuple(
        fc.array(arbTeksRingan, { minLength: lebar, maxLength: lebar }),
        fc.array(baris, { maxLength: 5 }),
      );
    });
    fc.assert(
      fc.property(arbDokumen, ([kepala, baris]) => {
        const csv = janaCsv(kepala, baris);
        expect(csv.startsWith("\uFEFF") && csv.endsWith("\r\n")).toBe(true);
        const hasil: string[][] = parse(csv, { bom: true, relax_column_count: false });
        const sepatutnya = [kepala.map(jangkaan), ...baris.map((b) => b.map(jangkaan))];
        // Cheap comparison on the hot path; `expect` only runs to print a failure.
        if (JSON.stringify(hasil) !== JSON.stringify(sepatutnya)) expect(hasil).toEqual(sepatutnya);
      }),
      { numRuns },
    );
  }, 60_000);
});

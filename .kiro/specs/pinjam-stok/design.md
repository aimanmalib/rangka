# Design — pinjam-stok

Written from `requirements.md` of this folder and from `apps/pinjam/src/domain/tempoh.ts` and `apps/pinjam/src/konfig.ts`. "R<n>" names a requirement of this spec; "S1…S7" are correctness properties.

## Layout
```
apps/pinjam/konfig.json                          + tetapan.pinjaman.unitMaks: 5                      (R3)
apps/pinjam/src/konfig.ts                        + unitMaks in TetapanPinjaman                       (R3)
apps/pinjam/src/domain/stok.ts                   PinjamanStok, stokTersedia, bolehPinjam              (R1, R2)
apps/pinjam/src/domain/stok.test.ts              unit tests: edges
apps/pinjam/src/domain/stok.property.test.ts     fast-check tests: S1…S7
```
No other file changes. No new dependency, no message key.

## Interface
```ts
export interface PinjamanStok {
  bilangan: number;
  mulaPada: number;
  dipulangkanPada?: number | null;
}
export function stokTersedia(kuantiti: number, pinjaman: readonly PinjamanStok[], sekarang: number): number;
export function bolehPinjam(kuantiti: number, pinjaman: readonly PinjamanStok[], bilangan: number, sekarang: number, had: number): boolean;
```
- `stok.ts` has no import, so it cannot read a clock, the setting or the database. It is pure and does not change its arguments.
- Back rule: a private helper `sudahPulang(p, sekarang)` = `typeof p.dipulangkanPada === "number" && p.dipulangkanPada <= sekarang`, written in the same form as `statusPinjaman` (Pinjam R4). A loan is out when `p.mulaPada <= sekarang && !sudahPulang`.
- `stokTersedia`: if `!Number.isInteger(kuantiti) || kuantiti < 0` return 0; sum `bilangan` of loans that are out; return `Math.max(0, kuantiti - keluar)`.
- `bolehPinjam`: `Number.isInteger(bilangan) && bilangan >= 1 && bilangan <= had && bilangan <= stokTersedia(...)`. Comparisons with `NaN` are false, so a bad `had` lets nothing pass without extra code.

## Data
No storage. The setting lives in `konfig.json` under `tetapan.pinjaman` (`hariLalai`, `hariMaks`, `unitMaks`). `TetapanPinjaman` gets `readonly unitMaks: number`, typed from the JSON like the others, so a missing key is a type error.

## Error handling
No throws and no error values. Invalid input gives the safe answer: `kuantiti` invalid gives 0 units and so false; a bad `bilangan` or `had` gives false.
Loans with a non-numeric `bilangan` are not guarded (the caller owns its data; a store will validate on write in a later slice). `NaN` in `bilangan` of a loan yields `NaN` units; `Math.max(0, NaN)` is `NaN`, so the function SHALL not be fed such rows. This is stated, not hidden: out of scope for this slice.

## Correctness properties
Generators: `arbKuantiti` (integer 0…1000), `arbPinjaman` (`bilangan` 1…20, `mulaPada` and `dipulangkanPada` near a generated `sekarang`, including equal to it, ±1 ms, `null`, `undefined`), lists of 0…30 loans, `had` from `fc.integer(1…50)`.

1. **S1 Matches a reference model.** For all valid inputs, `stokTersedia` equals `max(0, kuantiti − Σ bilangan of loans filtered by an independently written predicate)`. Validates R1.
2. **S2 Bounds.** For all inputs, the result is an integer in `0…kuantiti` for valid `kuantiti`. Validates R1.
3. **S3 Invalid kuantiti.** For every non-integer, negative, `NaN` or infinite `kuantiti`, `stokTersedia` is 0 and `bolehPinjam` is false. Validates R1, R2.
4. **S4 Order and purity.** Any permutation of the list gives the same result, and the list and its objects are unchanged afterwards (deep equal to a copy). Validates R1.
5. **S5 Back and not yet started.** A loan with `dipulangkanPada <= sekarang` or `mulaPada > sekarang` changes nothing (adding it leaves the result equal); a loan out at `sekarang` lowers the result by exactly `min(bilangan, result before)`. Validates R1.
6. **S6 Decision.** For all inputs, `bolehPinjam` is true iff `bilangan` is an integer, `1 <= bilangan <= had` and `bilangan <= stokTersedia`; non-integer `bilangan` (fractions, `NaN`, `±Infinity`) is always false. Validates R2.
7. **S7 Setting.** `tetapanPinjaman.unitMaks` is an integer >= 1, and `bolehPinjam` with `had = unitMaks` refuses `unitMaks + 1` units whatever the stock. Reads the value from the config, never asserts 5. Validates R2, R3.

Unit tests cover the edges the generators hit only by chance: `mulaPada === sekarang` (out), `dipulangkanPada === sekarang` (back), `dipulangkanPada === sekarang + 1` (out), `null` and absent, loans exceeding `kuantiti` (result 0, not negative), empty list, `kuantiti` 0, `bilangan` 0, 1, `had`, `had + 1`, `kuantiti` 2.5 and −1.

## Rollback
Delete `stok.ts` and its two test files, and remove `unitMaks` from `konfig.json` and `konfig.ts`. Nothing else reads them.

# Requirements — pinjam-stok (stock rule for lending)

## Introduction

Pinjam lends things to members (spec `pinjam`). An item usually exists in several units: ten screwdrivers, four lab kits.
This slice adds the pure rule that answers two questions: how many units of an item are free at an instant, and may a member take a
given number of units now. It is domain code only: no database, no screen, no route, no new dependency.

Skeleton requirements are in `rangka-teras`. "Pinjam R<n>" means a requirement of `.kiro/specs/pinjam`; plain R<n> means this spec.

## Glossary

- **Kuantiti**: the total number of units the organisation owns of one item.
- **Pinjaman stok** (`PinjamanStok`): one loan of `bilangan` units of one item, with a start instant `mulaPada` and an optional return instant `dipulangkanPada`.
- **Keluar (out)**: a loan is out at instant T when `mulaPada <= T` and it is not back at T.
- **Pulang (back)**: a loan is back at T when `dipulangkanPada` is a number `<= T`. This is the same rule as `statusPinjaman` in
  `apps/pinjam/src/domain/tempoh.ts` (Pinjam R4: status `dipulangkan` when the return instant is `<= T`).
- **Stok tersedia**: units free at T = `kuantiti` minus the units of every loan that is out at T, never below 0.
- **Had**: the most units one loan may take. It is the owner setting `tetapan.pinjaman.unitMaks` in `apps/pinjam/konfig.json`.
- **Sekarang**: the instant the caller asks about, in epoch ms. The domain never reads a clock.

## R1 — Units available
**User story:** As a pentadbir, I want to see how many units of an item are free right now, so that nobody is promised a unit that is out.
- WHEN `stokTersedia` is called with `kuantiti`, a list of loans and `sekarang` THEN the system SHALL return `kuantiti` minus the sum of `bilangan` of every loan that is out at `sekarang`.
- A loan SHALL be out at `sekarang` WHEN `mulaPada <= sekarang` AND NOT (`dipulangkanPada` is a number AND `dipulangkanPada <= sekarang`).
- WHEN `dipulangkanPada` is absent or `null` THEN the system SHALL treat the loan as not back.
- WHEN `mulaPada > sekarang` THEN the system SHALL NOT count the loan.
- WHEN `dipulangkanPada > sekarang` THEN the system SHALL count the loan as still out.
- The result SHALL NEVER be below 0, even when the loans out exceed `kuantiti`.
- IF `kuantiti` is not an integer or is negative THEN the system SHALL return 0.
- WHEN the list is empty THEN the system SHALL return `kuantiti` for a valid `kuantiti`.
- The order of the loans SHALL NOT change the result, and the function SHALL NOT change its arguments.

## R2 — May a member borrow
**User story:** As a member, I want the app to refuse a request for more than is free or more than one loan allows, so that I never get a unit that does not exist.
- WHEN `bolehPinjam` is called with `kuantiti`, loans, `bilangan`, `sekarang` and `had` THEN the system SHALL return true only when all of these hold:
  `bilangan` is an integer, `bilangan >= 1`, `bilangan <= had`, and `bilangan <= stokTersedia(kuantiti, pinjaman, sekarang)` (R1).
- IF `bilangan` is not an integer (including `NaN`, `Infinity`, a fraction), or is below 1, THEN the system SHALL return false.
- IF `bilangan` is above `had` THEN the system SHALL return false even when enough units are free.
- IF `bilangan` is above the units available THEN the system SHALL return false even when it is within `had`.
- IF `kuantiti` is invalid (R1) THEN the system SHALL return false, because no unit is available.
- The function SHALL NOT validate `had` beyond the comparison: a `had` below 1 or not a number lets no `bilangan` pass.

## R3 — Limit as an owner setting
**User story:** As a pentadbir, I want the per-loan unit limit to be a setting, so that I can change it without a developer.
- The system SHALL hold `tetapan.pinjaman.unitMaks` in `apps/pinjam/konfig.json`, with the value 5.
- The system SHALL expose it as `unitMaks` in `tetapanPinjaman` of `apps/pinjam/src/konfig.ts`, next to `hariLalai` and `hariMaks`.
- The pure functions SHALL take the limit as the parameter `had` and SHALL NOT import the setting (as `hariPinjamSah` takes `had`).
- Tests SHALL read the limit from `tetapanPinjaman` or generate it, and SHALL NOT assert the value 5.

## Out of scope
- Database tables, migrations, and storing loans or item quantities.
- Screens, routes, server actions and messages (no user-facing text is added, so no message key changes).
- Reserving units for a future date, or checking that a loan fits a whole future period. Only the instant `sekarang` is checked.
- Late status, due dates and days late (Pinjam R4, already in `tempoh.ts`).
- Per-member limits, roles, audit entries and notifications.
- Any new dependency.

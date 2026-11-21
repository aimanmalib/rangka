# Requirements — pinjam (App C: lending things to members)

## Introduction

Pinjam ("Lend") lets an organisation lend things to its members: lab kits, workshop tools, haunted-house props.
It is app C on the Rangka skeleton (`apps/pinjam`, created with `pnpm rangka baharu pinjam --tajuk-ms Pinjam --tajuk-en Lend`).
It reuses the skeleton requirements of `rangka-teras` and does not restate them. In this file "skeleton R<n>" means a requirement of
`rangka-teras`; plain R<n> means this spec.

This first slice builds only the starting point: the generated app and its first screen, the item catalogue, with an honest empty state.
No database tables exist yet, so the catalogue cannot hold items and the screen never shows any.

## Glossary

- **Barang**: an item that can be lent (a lab kit, a tool, a prop).
- **Katalog**: the list of all barang of an organisation.
- **Pentadbir**: administrator, the skeleton role that manages the organisation (skeleton R4).
- **Keadaan kosong**: empty state, the screen shown when a list has nothing to show.
- **Pinjam app**: the system under specification, `apps/pinjam`.

## R1 — Item catalogue screen
**User story:** As a member, I want a catalogue screen, so that I know where the things I can borrow will be listed.
- The Pinjam app SHALL provide a screen at `/<locale>/barang` for each locale of the skeleton (`ms`, `en`), using the shared app shell
  and the shared UI kit of `@rangka/ui`.
- WHEN a visitor opens the app home THEN the Pinjam app SHALL show a link to the item catalogue screen.
- WHEN the item catalogue screen renders THEN the Pinjam app SHALL show a translated page heading and SHALL let the visitor return to the app home.
- The screen SHALL have no horizontal overflow at 320 px, touch targets of at least 44 px and visible keyboard focus, using design tokens only (skeleton R7).

## R2 — Honest empty state
**User story:** As a member, I want the empty catalogue to say what it is for, so that I am not shown fake items or controls that do nothing.
- WHEN there are no barang THEN the Pinjam app SHALL show an empty state that says what the catalogue will hold and that a pentadbir adds items.
- WHILE no item storage exists THEN the Pinjam app SHALL treat the catalogue as empty and SHALL NOT show invented items.
- The empty state SHALL NOT contain a button or link that has no working target.

## R3 — Messages and configuration
**User story:** As a developer, I want all text and owner-editable values outside the code, so that the app stays bilingual and configurable.
- WHEN any text is shown THEN the Pinjam app SHALL read it from `apps/pinjam/mesej/ms.json` or `apps/pinjam/mesej/en.json`, with identical keys in both files
  and `ms` as default (skeleton R2).
- Every message key used in `apps/pinjam/src` SHALL exist in both message files.
- Any number or list an owner may want to change SHALL live in `apps/pinjam/konfig.json`, not in code.

## R4 -- Loan period and status (domain only)
**User story:** As a pentadbir, I want a clear rule for when a loan is due and what state it is in, so that borrowers and staff read the same answer.
- WHEN a loan starts on a local date D in the organisation time zone with a loan period of N days THEN the due instant SHALL be the END of
  local day D + N, that is the exclusive end = the start of local day D + N + 1, computed with the skeleton time-zone helpers
  (`packages/teras/src/waktu`) and correct across DST changes.
- N SHALL default to `tetapan.pinjaman.hariLalai` and SHALL be rejected WHEN it is not an integer in 1 ... `tetapan.pinjaman.hariMaks`
  (both in `apps/pinjam/konfig.json`).
- A loan SHALL have exactly one status at an instant T: `dipulangkan` WHEN it has a return instant <= T, otherwise `lewat` WHEN T >= the due
  instant, otherwise `dipinjam`.
- Days overdue SHALL be 0 unless the status is `lewat`, and then SHALL be the number of local days from the due date to the local date of T,
  at least 1.

## Out of scope
- Database tables and migrations for barang.
- Adding or editing items and borrowing. The due-date and status rules are now in R4; storing loans and showing them on screens stay out of scope.
- Reminders and notifications.
- Sign-in, roles and the organisation-scoped routes (`o/[slug]`).
- Seed and demo data.

These are later tasks.

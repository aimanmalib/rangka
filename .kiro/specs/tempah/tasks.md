# Tasks — tempah

Phases: P6 (this week, read-only grid, no sign-in), P7 (booking UI, sign-in, roles, approval, settings screen), P8 (report, CSV, QR).
Property numbers (P1…P16) refer to `design.md` → "Correctness properties". Each task is one small commit (< 1 500 added lines).

## Phase P6

- [x] 1. Generate the app and wire the workspace
  - `pnpm rangka baharu tempah`; confirm `pnpm typecheck` passes on the untouched template.
  - Add dependencies: drizzle-orm, @libsql/client, zod (same versions as teras), fast-check 4.10.2, drizzle-kit, tsx (dev). Add scripts `db:jana`, `seed`.
  - Add the `apps/tempah` project to root `vitest.config.ts` (`@` alias, `src/**/*.test.ts`).
  - _Requirements: R1_
- [x] 2. Move `tarikhDiZon` and `tambahHari` (and their tests) from `apps/laman/src/lib/tarikh.ts` to `packages/teras/src/waktu/tarikh.ts`, export from `@rangka/teras`, point laman at it. No copy.
  - _Requirements: R1, R4_
- [x] 3. Tempah tables and migrations
  - `src/db/skema.ts`: `sumber`, `tempahan`, `tetapanTempah` with the indexes, CHECKs and composite FK from the design.
  - `drizzle.config.ts`; generate `drizzle/0000` (tables) and a custom `0001` (overlap triggers on INSERT and on UPDATE OF status).
  - `src/db/sedia.ts` (`sediaDb`, own journal table `__drizzle_migrations_tempah`), `src/db/ujian.ts` (`dbUjianTempah`), `src/lib/pelayan.ts` (`dapatDb`).
  - Tests: both journals coexist and re-running is a no-op; the trigger refuses an overlapping blocking insert and allows a back-to-back one; the composite FK refuses another organisation's sumber.
  - _Requirements: R1, R2, R4, R7_
- [x] 4. Tempah settings: schema, defaults, storage
  - `konfig.json` `tetapan.tempah` defaults; `src/tetapan/skema.ts` (`skemaTetapanTempah`, `tetapanTempahLalai`, parsed at load); `src/konfig.ts` validates it.
  - `src/servis/tetapan.ts`: `bacaTetapanTempah` (defaults when no row or invalid), `simpanTetapanTempah` (pentadbir only, one transaction with audit, no audit when unchanged).
  - _Requirements: R1, R3_
  - _Properties: P11, P12_
- [x] 5. Shared test generators and fixtures: `src/ujian/penjana.ts` (`arbZon`, `arbTarikh`, `arbWaktuOperasi`, `arbTetapanTempah`, `arbJulat`, `arbStatus`, `arbOperasi`) and `src/ujian/fixture.ts` (org, users, sumber, settings helpers). Tests never assert default numbers.
  - _Requirements: R1, R3_
- [x] 6. Pure domain modules (no DB, no clock reads)
  - `waktu.ts` (zone offset, `tempatanKeUtc`, local reading), `slot.ts` (`janaSlot`, `keadaanSlot`), `bertindih.ts` (`bertindih`, `statusMenyekat`, `cariKonflik`), `had.ts` (`semakHad`), `status.ts` (`peralihanSah`, `perluSemakBertindih`).
  - Plain unit tests for edge cases the properties do not cover: a spring-forward gap, a repeated autumn hour, `Australia/Lord_Howe`, a closed weekday.
  - _Requirements: R3, R4, R5, R6, R7, R9_
  - _Properties: P3, P4, P7_
- [x] 7. Sumber service: `senaraiSumber`, `ciptaSumber`, `kemaskiniSumber` (rename, type must be in settings, capacity, active flag), each with audit; no hard delete.
  - _Requirements: R2, R1_
  - _Properties: P8_
- [x] 8. Booking service with the atomic overlap check
  - `buatTempahan`: role check (`pastikanPeranan` pentadbir or staf), sumber lookup, pure checks, one write transaction with `INSERT … SELECT … WHERE NOT EXISTS`, audit in the same transaction, `sibuk` on SQLITE_BUSY, `busy_timeout` set by `sediaDb`.
  - `ubahStatus` (core only: legal edges, conditional `UPDATE`, recheck clause, audit with old and new status), `senaraiTempahanHari`, `senaraiTempahanSaya`. Approval screens and the full permission matrix are P7.
  - _Requirements: R1, R6, R7, R9_
  - _Properties: P1, P2, P5, P6, P8, P9, P10_
- [x] 9. Messages: `mesej/{ms,en}.json` for `tempah.*`, `status.*` and every `ralat.tempah.*` key in the design; `pnpm semak-i18n` passes.
  - _Requirements: R1_
- [x] 10. Fictional seed data
  - `benih.json`: one organisation already created by the teras seed (slug `sk-cempaka-biru`), 5 to 6 sumber across several types (both languages), and tempahan on the next few days in all four statuses, booked through the service with an injected `sekarang`.
  - `src/benih/benih.ts` (`semaiTempah`, idempotent), `src/benih/jalan.ts`; root `seed` runs teras then Tempah. Fails with a clear message if the organisation or its users are missing.
  - Tests: second run adds nothing; seeded tempahan contain no overlap.
  - _Requirements: R1, R2_
  - _Properties: P1_
- [x] 11. Property tests, one file per group, shared generators
  - `src/domain/bertindih.property.test.ts` (P3), `slot.property.test.ts` (P4), `waktu.property.test.ts` (P7).
  - `src/servis/tempahan.property.test.ts` (P1, P2, P5, P6), `status.property.test.ts` (P9), `isolasi.property.test.ts` (P8), `serentak.property.test.ts` (P10, file DB in a temp folder, two connections).
  - `src/tetapan/skema.property.test.ts` (P11), `src/servis/tetapan.property.test.ts` (P12).
  - Each file states in a comment which property and requirements it validates.
  - _Requirements: R3, R4, R5, R6, R7, R9, R1_
  - _Properties: P1, P2, P3, P4, P5, P6, P7, P8, P9, P10, P11, P12_
- [x] 12. Read-only day grid `/[locale]/o/[slug]`
  - `page.tsx` per the design (slug → org, settings, active sumber, `janaSlot`, `senaraiTempahanHari`, `keadaanSlot`); `?tarikh`, `?jenis`, `?sumber`.
  - `src/komponen/GridSlot.tsx`, `JaluTarikh.tsx`, `TapisJenis.tsx` with CSS modules using tokens only; states have text labels; the grid scrolls inside its own container; closed day shows `KeadaanKosong`; unknown slug shows not-found.
  - Shows no booker names. Not deployable publicly until P7 sign-in exists (decision 3).
  - Checked at 320 px and on WebKit iPhone 13 (manual screenshot now, e2e in P7).
  - _Requirements: R4, R5, R8_
- [x] 13. Deploy plumbing: the image copies `apps/tempah/drizzle`; `RANGKA_MIGRASI_TEMPAH_DIR` documented in `deploy/README.md`. Ask the owner before changing `deploy/` or the `Dockerfile`.
  - _Requirements: R1_

## Phase P7

- [x] 14. Extract the shared server glue (`dapatDb`, auth instance with a per-app cookie name, `sesiSemasa`, `muatKonteksOrg`) and the sign-in form out of `apps/laman` into a shared package; laman consumes it unchanged in behaviour. Needs owner approval because it touches laman.
  - _Requirements: R1, R10_
- [x] 15. Tempah sign-in (`/[locale]/masuk`) and the org layout with the shared shell; not signed in or not a member → sign-in or refusal, no data shown. The grid page now reads the session.
  - _Requirements: R10, R1_
- [x] 16. `domain/izin.ts` permission matrix; every service entry point enforces it with `RalatAkses`; UI hides controls the role cannot use; booker names only for pentadbir and staf.
  - _Requirements: R10_
  - _Properties: P13_
- [x] 17. Booking flow on the grid: select a free range, one confirm action labelled with the range in local time, server action calling `buatTempahan`, conflict shown with `--semak` and a text label.
  - _Requirements: R6, R7, R8, R11_
- [x] 18. Approval workflow screens: queue for pentadbir (approve, reject with reason), cancel own or any, "my tempahan" list with status and reason.
  - _Requirements: R9, R10_
  - _Properties: P9_
- [x] 19. Settings screen `/[locale]/o/[slug]/tetapan` in Tempah: R3 settings and the sumber list (add, rename both languages, change type, deactivate); field errors; refuses removing a type still in use; states that existing tempahan are kept. Laman links to it.
  - _Requirements: R12, R2, R3_
  - _Properties: P11_
- [x] 20. Phone layout and e2e: 320 px no overflow, 44 px targets, sticky confirm action, left rail at ≥ 1024 px with content ≤ 960 px. Playwright WebKit iPhone 13: sign in as staf, book, see the conflict on a second attempt, cancel.
  - _Requirements: R11_

## Phase P8

- [x] 21. `domain/penggunaan.ts` and `servis/laporan.ts`: per sumber count, booked minutes, available minutes, utilisation for a week or month, cut at local midnight; report screen with right-aligned tabular figures.
  - _Requirements: R13_
  - _Properties: P15_
- [x] 22. CSV export: `domain/csv.ts` formula guard, UTF-8 download with local-time columns and locale names, audit `laporan.eksport`.
  - _Requirements: R13_
  - _Properties: P14_
- [x] 23. Printable QR per sumber: local QR generation (no network), A4 print page `sumber/[id]/cetak` without app navigation, QR ≥ 4 cm, inactive sumber shows the "not available" page. Choosing a QR library needs a recorded decision.
  - _Requirements: R14_
  - _Properties: P16_
- [x] 24. Record Tempah decisions (settings table, triggers, grid phase split, shared glue) in `docs/02-DECISIONS.md` with rollback notes; write the session logs in `docs/kiro/sesi/`.
  - _Requirements: R1_

## J17-1 — day grid opens on the next open day when today's slots have passed

- [x] 25. `tarikhAwal` takes `masihAdaSlot` (the page computes it with `janaSlot` for today) and returns `sebab` ("tutup" or "berlalu") when it jumps; the page shows `tempah.grid.lompatSlotBerlalu`; tests and one property in `paparan.awal.test.ts`.
  - _Requirements: R8_

## J17-2 — a demo copy's day 0 is the day the grid opens on

- [x] 26. `tarikhGridDibuka` in `domain/paparan.ts` (`janaSlot` + `tarikhAwal`, no `?tarikh`) is used by the day grid page and by `klonTempah` for the anchor date in both branches; tests in `klon.test.ts`, `klon.property.test.ts`, `paparan.awal.test.ts`.
  - _Requirements: R8_

# Tasks — hadir

Phases: P9 (core: sesi, rotating code, check-in, projector, sign-in), P10 (roles, manual mark, my attendance, settings screen, phone layout, e2e), P11 (report, CSV, empty and error states, polish).
Property numbers (P1…P19) refer to `design.md` → "Correctness properties". Each task is one small commit (< 1 500 added lines) with a session log in `docs/kiro/sesi/`.
Tasks 2 to 5 edit `apps/tempah`; the moves are recorded as decision D36 in `docs/02-DECISIONS.md` (design decision 7). Each move keeps the tests of the moved code and points Tempah at the new home. No copy is left behind.
Hadir is not deployable publicly until P10 is done (design decision 6).

## Phase P9

- [x] 1. Generate the app and wire the workspace
  - `pnpm rangka baharu hadir --tajuk-ms Hadir --tajuk-en Hadir`; confirm `pnpm typecheck` and `pnpm semak-i18n` pass on the untouched template, and run `pagar semak` to see what the template duplicates. The duplicates (stylesheet, locale layout, both not-found pages, language toggle) moved to `@rangka/aplikasi/kulit`; the app files and the generator templates are thin wrappers.
  - Add dependencies as in `apps/tempah/package.json` (drizzle-orm, @libsql/client, zod, better-auth, fast-check 4.10.2, drizzle-kit, tsx, vitest; csv-parse and jsqr as dev only when P11 needs them). No `uqr` here: it moves to teras in task 3. Add the script `test`; `db:jana` and `seed` come with tasks 6 and 14, when their files exist. The dev port is the generator's next free one after 3101.
  - Add the `apps/hadir` project to root `vitest.config.ts` (`@` alias, `src/**/*.test.ts`) with `apps/hadir/vitest.config.ts` and a first test of `src/konfig.ts`. The root `seed` chain (teras, Tempah, then Hadir) is wired in task 14.
  - _Requirements: R1_
- [x] 2. Move the service result helpers from `apps/tempah/src/servis/hasil.ts` (`Gagal`, `gagal`, `ParamRalat`, `adalahRalatSibuk`) to `packages/teras/src/hasil.ts`, export from `@rangka/teras`; `adalahRalatBertindih` stays in Tempah and imports the shared helper. Move the matching tests.
  - _Requirements: R1, R14_
- [x] 3. Move the QR SVG code from `apps/tempah/src/domain/qr.ts` (`arasEcc`, `matriksQr`, `svgQr`) to `packages/teras/src/qr.ts`, export from `@rangka/teras`; `urlQrSumber` stays in Tempah. The `uqr` dependency moves from `apps/tempah/package.json` to `packages/teras/package.json`. Move `qr.test.ts` and the matrix part of `qr.property.test.ts`; Tempah keeps the URL tests.
  - _Requirements: R1, R9_
- [x] 4. Move `PanelTidakTersedia.tsx` and `PanelTiadaAkses.tsx` from `apps/tempah/src/kerangka/` to `packages/ui/src/kerangka/`, with the `lajur`, `tajuk` and `panel` CSS they borrow from `aplikasi.module.css` and `tolak.module.css` (tokens only). The link becomes a slot (`pautan: ReactNode`) so `@rangka/ui` does not import an app router. Export from `@rangka/ui/kerangka`; add render tests; point Tempah at them.
  - _Requirements: R1, R14_
- [x] 5. Move the layout and shell glue that Hadir would otherwise copy: `lib/keputusanLayout.ts` (with its test), `BarRangkaTempah.tsx` and `NavRangkaTempah.tsx` to `packages/aplikasi` as `keputusanLayout`, `BarRangkaApp`, `NavRangkaApp`. The i18n namespace, the `Pautan` and the language toggle become props. Do exactly what `pagar semak` flags after task 1; stop and ask if it flags more of Tempah.
  - _Requirements: R1_
- [x] 6. Hadir tables, migrations and the test database
  - `src/db/skema.ts`: `sesi_hadir`, `jangkaan`, `kehadiran`, `kod_tetingkap`, `cubaan_kod`, `tetapan_hadir` with the indexes, CHECKs, UNIQUE (sesi_id, pengguna_id) and composite FKs of the design.
  - `drizzle.config.ts`; generate `drizzle/0000` (tables) and a custom `0001` (kehadiran triggers: no UPDATE, DELETE only when `manual = 1`). Add the script `db:jana` (`drizzle-kit generate`) to `apps/hadir/package.json`.
  - `src/db/sedia.ts` (journal `__drizzle_migrations_hadir`), `src/db/ujian.ts` (`dbUjianHadir`), `src/lib/pelayan.ts` (`ciptaPelayan({ namaKuki: "hadir", … })`, `RANGKA_MIGRASI_HADIR_DIR`).
  - Tests: the three journals coexist and a second run is a no-op; the unique index refuses a second kehadiran; both triggers fire; the composite FK refuses another organisation's sesi; the CHECKs on status/tamat, grace and digits-only kod hold.
  - _Requirements: R1, R2, R5, R6, R7, R8_
- [x] 7. Hadir settings: schema, defaults, storage
  - `konfig.json` `tetapan.hadir` (defaults) and `tetapan.hadirHad` (bounds); `src/tetapan/skema.ts` (`binaSkemaTetapanHadir`, `skemaTetapanHadir`, `tetapanHadirLalai`); `src/konfig.ts` parses defaults against bounds at load and checks `10^maks ≤ 2^48`.
  - `src/servis/tetapan.ts`: `bacaTetapanHadir` (defaults when no row or invalid), `simpanTetapanHadir` (pentadbir only in P9 via `pastikanPeranan`, refuses removing a type in use, one transaction with audit, no audit when unchanged).
  - _Requirements: R1, R3_
  - _Properties: P13_
- [x] 8. Shared test generators and fixtures: `src/ujian/penjana.ts` (`arbSetelan`, `arbMula`, `arbSelang`, `arbZon`, `arbAcak`, `arbAhli`, `arbOperasi`, `arbKodTaip`), `src/ujian/fixture.ts` (organisations, users with roles, sesi helpers), `src/ujian/servis.ts` (run an `arbOperasi` sequence against the services and a reference model). Tests never assert default numbers.
  - _Requirements: R1, R3_
- [x] 9. Pure domain modules (no DB, no clock reads, no random source of their own)
  - `tetingkap.ts`, `kod.ts`, `keadaan.ts`, `cubaan.ts`, `status.ts`, `jangkaan.ts`, `kiraan.ts`, `urlDaftar.ts`, `paparan.ts`.
  - Unit tests for the edges the properties do not name: a window edge to the millisecond, `sekarang = mula`, `sekarang < mula`, code length 1 and the maximum, leading zeros, the exact late threshold, an empty expected list.
  - _Requirements: R2, R4, R5, R6, R7, R8_
  - _Properties: P1, P2, P3, P4, P10_
- [x] 10. Sesi service
  - `bukaSesi` (type from settings, length, expected list by roles or chosen subset, snapshot of the six settings, audit), `tutupSesi` (manual close, deletes codes, audit), `tutupLuput` (lazy auto-close, `tamat = mula + panjang`), `senaraiSesi`, `bacaSesi`. Membership check only; roles come in P10.
  - _Requirements: R1, R2, R3, R5_
  - _Properties: P8, P11, P13, P14_
- [x] 11. Code service and projector payload
  - `servis/kod.ts` `pastikanKod` (select, then write transaction, `INSERT … ON CONFLICT DO NOTHING`, re-select, excludes the codes of `n−1` and `n+1`); `servis/denyut.ts` `bacaDenyut` (kod, window, `bakiMs`, x, y, extras, state; refuses a closed or not-started sesi without creating a code).
  - _Requirements: R4, R6, R9_
  - _Properties: P4, P5_
- [x] 12. Check-in service
  - `servis/daftarMasuk.ts` with the algorithm of the design: refusals before the insert, already-marked success, lockout without comparing, constant-time compare, `INSERT … ON CONFLICT DO NOTHING RETURNING`, audit without the kod, `sibuk` on SQLITE_BUSY. `kehadiranSaya` is P10.
  - _Requirements: R1, R5, R6, R7, R8, R14_
  - _Properties: P1, P2, P6, P7, P8, P9, P12, P14_
- [x] 13. Messages: `mesej/{ms,en}.json` for `hadir.*`, `status.hadir.*` and every `ralat.hadir.*` key in the design (including `hariTandaManual` and the lockout text with seconds); `pnpm semak-i18n` passes.
  - _Requirements: R1, R14_
- [x] 14. Fictional seed data for `sk-cempaka-biru`
  - `benih.json`: three or four sesi (one `dibuka`, the rest closed), an expected list from roles in one and a chosen subset in another, a dozen invented names already created by the teras seed (no new real-looking people), check-ins through `daftarMasuk` with a fixed `acak` and an injected `sekarang` relative to now, one extra outside the list.
  - `src/benih/benih.ts` (`semaiHadir`, idempotent), `src/benih/jalan.ts`. Add the script `seed` (`tsx src/benih/jalan.ts`) to `apps/hadir/package.json` and extend the root `seed` chain: teras, Tempah, then Hadir. Fails with a clear message if the organisation or its users are missing. The seed never prints a kod.
  - Tests: a second run adds nothing; no seeded sesi has two kehadiran for one person; the open sesi has a valid kod at the injected time.
  - _Requirements: R1, R2, R5_
  - _Properties: P6_
- [x] 15. Property tests, domain group (no DB), shared generators
  - `src/domain/tetingkap.property.test.ts` (P1, P2, P3), `kod.property.test.ts` (P4, `janaKod`), `kiraan.property.test.ts` (P10).
  - Each file states in a comment which properties and requirements it validates. `numRuns` default.
  - _Requirements: R4, R5, R6, R7, R13_
  - _Properties: P1, P2, P3, P4, P10_
- [x] 16. Property tests, service group (small `numRuns`, 10 to 50)
  - `src/servis/daftarMasuk.property.test.ts` (P1, P2 through the service, P6, P8, P9), `isolasi.property.test.ts` (P11), `audit.property.test.ts` (P12), `tetapan.property.test.ts` (P13), `jangkaan.property.test.ts` (P14), `src/tetapan/skema.property.test.ts` (P13 schema).
  - _Requirements: R1, R2, R3, R5, R6, R7, R8_
  - _Properties: P1, P2, P6, P8, P9, P11, P12, P13, P14_
- [x] 17. Property tests, concurrency group: `src/servis/serentak.property.test.ts` (P5, P7), file DB in a temp folder, two connections (`sambungDb`), N from 2 to 8, few runs.
  - _Requirements: R6, R7_
  - _Properties: P5, P7_
- [x] 18. Sign-in and organisation layout
  - `/[locale]/masuk` and `/api/auth/[...all]` as in Tempah; `o/[slug]/layout.tsx` with the shared shell, `keputusanLayout`, the refusal panel from task 4. Not signed in → sign-in with `?ke=`; non-member → refusal; unknown slug → not found. `konfig.json` `tetapan.navigasi` (sesi, saya) and `domain/navigasi.ts`.
  - _Requirements: R1, R7, R10, R14_
- [x] 19. Sesi list and open-a-sesi screen
  - `o/[slug]/page.tsx` (runs `tutupLuput`; staf and pentadbir see all sesi with state and count, pengguna sees open sesi to check in to; empty state with "open a sesi"), `sesi/baharu/` with `BorangSesi` (title, type from settings, length defaulting to the setting, expected by roles or chosen members) and its server action.
  - Server-side validation shows translated field errors; the UI hides "open a sesi" from pengguna but P9 enforces membership only.
  - _Requirements: R2, R5, R14_
- [x] 20. Projector page `o/[slug]/sesi/[id]/paparan/` and `paparan/denyut/route.ts`
  - Server render holds no kod. `PapanKod` (client) polls every `saatDenyut` read on page load, also when its countdown hits 0, counts down with `performance.now()` from the server `bakiMs`, hides the kod at 0 or on a failed poll, keeps the last count, shows the closed state with the final count, lists no names, shows the local QR (`svgQr` from teras, `urlDaftarMasuk`). The route sends `Cache-Control: no-store` and never writes the kod to a log or an error.
  - Reduced motion: the bar does not animate. Text states for current, not current, waiting, closed.
  - _Requirements: R6, R9_
  - _Properties: P18_
- [x] 21. Check-in page `o/[slug]/hadir/[id]/` and `tindakan.ts`
  - `BorangKod` (`inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength = panjangKod`, digits only, `aria-live` result); the action reads the session, calls `daftarMasuk`, returns translated states: success, already marked with the original time, wrong code, locked with seconds, closed, busy. Unknown, other-organisation and closed sesi show the same "not available" panel. The URL carries no kod.
  - _Requirements: R7, R8, R14_
- [ ] 22. Deploy plumbing: the image copies `apps/hadir/drizzle`; `RANGKA_MIGRASI_HADIR_DIR` and the `BETTER_AUTH_URL` use for the QR origin documented in `deploy/README.md`. Done in build phase P12 (deploy), together with Tempah's deploy task 13.
  - _Requirements: R1_

## Phase P10

- [x] 23. Teras `pastikanDibenarkan(db, org, aktor, semak)` in `akses.ts` (additive, same `RalatAkses`), with a test; Tempah's `pastikanIzin` becomes a one-line call to it.
  - _Requirements: R1, R10_
- [x] 24. `domain/izin.ts` (one table per R10, `boleh`, `kebenaran`) and `servis/akses.ts`; every service entry point enforces it with `RalatAkses` (open, close, projector payload, list, manual mark, settings, report); the UI hides controls the role cannot use; `domain/navigasi.ts` filters by permission. "Own" means `pembuka_id`.
  - _Requirements: R10_
  - _Properties: P15_
- [x] 25. Attendance list and manual mark: `o/[slug]/sesi/[id]/` (names, status, manual flag, extras shown apart, close button) with `tandaManual` and `batalManual` (expected person or member only, open or within `hariTandaManual` days after `tamat`, audit with marker, person and sesi).
  - _Requirements: R5, R7, R10_
  - _Properties: P6, P16_
- [x] 26. My attendance: `kehadiranSaya` and `o/[slug]/saya/` (own kehadiran only, local time, status, no names of others).
  - _Requirements: R10_
- [x] 27. Settings screen `o/[slug]/tetapan/`: all R3 settings with translated field errors, type list editor, refusal of a type in use, the note that a change applies to new sesi only and nothing existing changes, refusal panel for non-pentadbir.
  - _Requirements: R12, R3_
  - _Properties: P13_
- [x] 28. Phone layout: 320 px with no horizontal overflow, 44 px targets, focus ring, sticky "Hadir" action, left rail at ≥ 1024 px with content ≤ 960 px. `KerangkaAplikasi` gains `lebarPenuh` (small change in `@rangka/ui`, with a test) so the projector page can use the full width; the code is the largest element at 1920 × 1080 and the page stacks at 320 px.
  - _Requirements: R11, R9_
- [x] 29. e2e (Playwright WebKit iPhone 13): staf opens a sesi, a pengguna signs in and checks in with the shown kod, a wrong kod is refused, a second check-in shows "already marked", staf closes the sesi and a further check-in is refused.
  - _Requirements: R11_

## Phase P11

- [x] 30. Move `domain/waktu.ts` (`tempatanKeUtc`, `bacaanTempatan`, `ofsetZon`, with tests) from Tempah to `packages/teras/src/waktu/zon.ts`, export from `@rangka/teras`; point Tempah at it. Needed for the local-midnight cuts.
  - _Requirements: R1, R4_
- [x] 31. Move `domain/csv.ts` (`selCsv`, `janaCsv`, with `csv.test.ts` and `csv.property.test.ts`) from Tempah to `packages/teras/src/csv.ts`, export from `@rangka/teras`; point Tempah at it.
  - _Requirements: R1, R13_
  - _Properties: P17_
- [x] 32. Report: `domain/laporan*.ts` and `servis/laporan.ts` (per sesi: expected, hadir, lewat, absent, extras, percentage or none; per person: sesi expected in, attended, percentage; `dibuka` sesi shown as not final and left out of the per-person percentage; week or month cut at local midnight with `zonMasa`). Page `o/[slug]/laporan/` with right-aligned tabular figures; pentadbir only.
  - _Requirements: R13, R4, R10_
  - _Properties: P10, P19_
- [x] 33. CSV export `laporan/csv/route.ts`: per sesi, per person and per kehadiran rows, local-time columns, status, manual flag, labels in the user's locale, the shared `janaCsv`, no kod, audit `laporan.hadir.eksport`; 403 plain text for anyone else; export disabled on an empty period.
  - _Requirements: R13, R14_
  - _Properties: P12, P17_
- [x] 34. Empty and error states: every refusal of R7 and R8 has its own `ralat.*` or `status.*` key in both languages and an accessible text; empty states for no open sesi (with "open a sesi" for staf and pentadbir), an empty period, an expired or unknown sesi; a translated "try again" for a busy database and a check that a retry creates one row. `pnpm semak-i18n` passes.
  - _Requirements: R14, R7, R8_
  - _Properties: P7_
- [x] 35. QR URL and sign checks: `urlDaftarMasuk` tests and decoding of the projector QR (jsqr, dev only), no kod in any URL or rendered HTML of the projector page.
  - _Requirements: R9, R6_
  - _Properties: P18_
- [x] 36. Record the Hadir decisions (table `sesi_hadir`, code creation and neighbour rule, lazy close, sixth snapshot column, `hariTandaManual`, shared moves) in `docs/02-DECISIONS.md` with rollback notes; write the session logs in `docs/kiro/sesi/`; run `bash scripts/gerbang-ujian.sh`.
  - _Requirements: R1, R3_

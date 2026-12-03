# Tasks — demo

Slices: P11b-a (data layer, clone, expiry, reset script), P11b-b (sign-up off, rate limit), P11b-c (buttons, start route, laman links), P11b-d (e2e).
Property numbers (D1…D10) refer to `design.md` → "Correctness properties". Each task is one small commit (< 1 500 added lines) with a session log in `docs/kiro/sesi/`.
Where a property exists the test file is written first, then the code. Tests read limits from generated settings and never assert the default numbers.

## P11b-a — data layer, clone, expiry, reset

- [x] 1. Settings: `packages/aplikasi/demo.lalai.json`, zod schema and loader `@rangka/aplikasi/demo` (`tetapanDemo`), app override key `tetapanDemo`, fail loudly on invalid (lifetime above max, prefix too long, bad role, empty buttons).
  - Tests first: schema accepts iff the R8 rules hold (independent predicate); the defaults file passes.
  - _Requirements: R8_
- [x] 2. Teras migration `0001_demo` (the next index in the teras journal) with `demo_templat`, `demo_organisasi`, `demo_pengguna`, `demo_had` and Drizzle tables in `skema.ts`. Tests: cascades from organisation and user, journal coexists with the app journals, re-run is a no-op.
  - _Requirements: R1, R4_
- [x] 3. Pure helpers in `packages/teras/src/demo/`: `slug.ts` (prefix + base32 of ≥ 80 bits from an injected random source), `anjak.ts` (shift in ms and in local days), `ip.ts` (`dalamCidr`, `ipKlien`). Tests first (D3, D9 without DB).
  - _Requirements: R1, R2, R5_
  - _Properties: D3, D9_
- [x] 4. Shared test generators and fixtures: `arbTemplat`, `arbSekarang`, `arbIp`, `arbProksi`, `arbKepala`, `arbOperasi`; a fixture that seeds a template for Tempah and for Hadir through the real services.
  - _Requirements: R2_
- [x] 5. Clone, teras part: `klonTenan` (organisation, settings, members as new users, id map, `demo_*` rows) with a registration point for the app part. Test D2 for the teras tables, D1 for two clones.
  - _Requirements: R1, R2_
  - _Properties: D1, D2_
- [x] 6. Clone, Tempah part `apps/tempah/src/demo/klon.ts` and `padam.ts` (sumber, tempahan, settings; whole-day shift) registered in `lib/pelayan.ts`. Tests: D2 and D3 on Tempah rows; the overlap trigger holds.
  - _Requirements: R2_
  - _Properties: D2, D3_
- [x] 7. Clone, Hadir part `apps/hadir/src/demo/klon.ts` and `padam.ts` (sesi, jangkaan, kehadiran, settings; no kod or counter; ms shift). Tests: D2 and D3 on Hadir rows; immutability triggers allow the inserts; an open template sesi stays open.
  - _Requirements: R2_
  - _Properties: D2, D3_
- [x] 8. Expiry `bersihLuput` and `bersihSemua` with audit `demo.tamat` under the template organisation. Tests first: D4 (non-demo slug with the prefix, other app's tenant, users and sessions gone), D10 audit contents.
  - _Requirements: R4, R8_
  - _Properties: D4, D10_
- [x] 9. Reset script `scripts/demo-set-semula.ts` and root script `demo:set-semula`; writes `demo_templat` only when absent; counts only in the output. Tests: run twice, equal state and exit 0 (D6). Note in the task log the P12 cron facts (`PATH=/usr/bin:/bin`, Node 22 path in an env var); do not edit `deploy/`.
  - _Requirements: R7_
  - _Properties: D6_

## P11b-b — sign-up off, rate limit

- [x] 10. Sign-up off: `daftarAwam` option in `ciptaAuth`, 403 wrapper in `pengendaliAuth`, message `ralat.demo.daftarTutup`. Tests first: D7 (all bodies and paths), seeded sign-in still works, the seed and clone do not use the public endpoint. Confirm in the test that better-auth's own option alone does not give 403.
  - _Requirements: R6_
  - _Properties: D7_
- [x] 11. Rate limit and cap in `demo/had.ts`: key = HMAC(`RANGKA_DEMO_RAHSIA`, `aplikasi` + address), secret ≥ 32 chars required while demo is on (else the demo is off with one log line, never the value), window counter upsert, `had`/`penuh` results, audit `demo.had` once per window. Tests first: D8 (incl. same address in the other app has its own budget), D10 (cap never exceeded, no address or hash in audit). Include a two-connection file-DB test with N concurrent starts of one address (limit holds).
  - _Requirements: R5, R8_
  - _Properties: D8, D10_

## P11b-c — buttons, start route, laman links

- [x] 12. Spike and decision: verify `internalAdapter.createSession` + cookie helper in the pinned better-auth version; if absent use the fallback of the design. Record the choice in `docs/02-DECISIONS.md` with a rollback note. Then session issuance in `mula.ts` with `expiresAt = min(session length, tamat_pada)`. Test: the cookie it sets is accepted by `getSession` of the same host.
  - _Requirements: R1, R3_
- [x] 13. Shared handler `pengendaliMula` in `@rangka/aplikasi/demo` (steps 0–6 of the design: Origin/Referer check, settings, address, limit, reuse, sweep + cap + clone, session, redirect); error redirects with translated keys. Tests first: foreign or missing Origin gives 403 and creates nothing, D5 reuse and role switch, D1 through the handler, expired tenant refused.
  - _Requirements: R1, R3, R4, R5_
  - _Properties: D1, D5, D10_
- [x] 14. Mount in Tempah and Hadir (`app/api/demo/mula/route.ts`: `POST` = handler, `GET` answers 405 and creates nothing, `Cache-Control: no-store`, `noindex`), registrations in `lib/pelayan.ts`, layout treats an expired tenant as not found. Test with the real app DB and the seed.
  - _Requirements: R3, R4_
- [x] 15. Messages `demo.*` and `ralat.demo.*` in `packages/teras/mesej/{ms,en}.json`; `ButangDemo` in `@rangka/aplikasi/masuk` shown by `BorangMasuk` when demo is on: one `<form method="post">` per button, busy state against double press, above the password form with `?demo=1` and below it otherwise, with the `?demo=` alert; tokens only, ≥ 44 px, `pnpm semak-i18n` passes. Render tests for on, off, both positions and each error.
  - _Requirements: R3, R8_
- [x] 16. Laman: each demo card in `apps/laman` links to the app's sign-in page `<url>/<lokal>/masuk?demo=1` and starts nothing (no call to the start route); set `sedia` true only after the public check (P12). Test the link targets for ms and en.
  - _Requirements: R3_

## P11b-d — e2e

- [x] 17. Playwright WebKit iPhone 13, one file per app: (Tempah) open `/ms/masuk?demo=1` (as from a laman card), press "Try as teacher" (a real form POST), land in the org home within the time budget of the test, book a free slot; open a second browser context, press "Try as admin", see none of the first visitor's booking (D1); same context presses the other button and stays in the same tenant (D5). (Hadir) "Try as admin", open a sesi, projector shows a kod.
  - _Requirements: R1, R3_
  - _Properties: D1, D5_
- [x] 18. e2e for refusals: sign-up request answers 403 (D7); `GET /api/demo/mula` answers 405 and creates no tenant; a `POST` with a foreign `Origin` answers 403 and creates no tenant; a double press sends one request; the (N+1)th start from one address shows the translated rate-limit message and creates no tenant (D8, limits taken from the loaded settings); 320 px no horizontal overflow on both sign-in pages with the buttons.
  - _Requirements: R3, R5, R6_
  - _Properties: D7, D8_
- [x] 19. Record the demo decisions (tenant per host, POST-only route with Origin check, peer from `x-forwarded-for`, sign-up off, clone design) in `docs/02-DECISIONS.md` with rollback notes; session logs in `docs/kiro/sesi/`; run `bash scripts/gerbang-ujian.sh`.
  - _Requirements: R1, R8_

## J9a — seed password and template restore

- [x] 20. Spec: R9 in `requirements.md`, design section, these tasks.
  - _Requirements: R9_
- [x] 21. `kataLaluanBenih`, `semai` with `pilihan.kataLaluan`, password and organisation-name sync, `kataDitukar`; callers `jalan.ts` and `semaiTeras.ts` pass the value. Tests in `benih.test.ts`.
  - _Requirements: R9_
- [x] 22. `pulihTemplatTempah` and its use in `semaiTempahDemo`. Test in `apps/tempah/src/demo/semai.test.ts`.
  - _Requirements: R9_
- [x] 23. `deploy/deploy.sh` creates `RANGKA_KATA_BENIH` once when demo is on.
  - _Requirements: R9_

## J9 — open sesi in every Hadir copy

- [x] 24. Spec: R10 in `requirements.md`, design section, these tasks.
  - _Requirements: R10_
- [x] 25. `klonHadir` copies an expiry-closed sesi as open when its shifted planned end is after the clone instant; header comment updated; tests in `klon.test.ts` and `klon.property.test.ts`.
  - _Requirements: R10_
- [x] 26. `tutupLuput` closes nothing for a demo template; tests in `sesiTutup.test.ts`.
  - _Requirements: R10_
- [x] 27. `pulihTemplatHadir`, new `semaiHadirDemo(db, saatTemplat, sekarang)`, the one call in `scripts/demo-set-semula.ts`; tests in `semai.test.ts`.
  - _Requirements: R10_

## J10 — join the scanned demo sesi

- [ ] 28. Spec: R11 in `requirements.md`, design section, these tasks.
  - _Requirements: R11_
- [ ] 29. `apps/hadir/src/demo/sertai.ts` (`uraiKeSertai`, `cariSertai`, `pilihAhliSertai`); tests in `sertai.test.ts`.
  - _Requirements: R11_
- [ ] 30. Shared exports from `@rangka/aplikasi/demo/pelayan`, error code `sertaiTiada` and its messages, `pengendaliSertai` in `apps/hadir/src/demo/sertaiHttp.ts`, the route; tests in `sertaiHttp.test.ts`.
  - _Requirements: R11_
- [ ] 31. `BlokSertai`, the `sertai` prop of `BorangMasuk`, messages `demo.sertai.*`; render test.
  - _Requirements: R11_
- [ ] 32. Hadir sign-in page passes `sertai` when `cariSertai` finds a live copy.
  - _Requirements: R11_
- [ ] 33. Run the demo, masuk and hadir tests and `semak-i18n`; report counts.
  - _Requirements: R11_
- [x] 34. Join block marked as part of the demo X-ray region (`data-rangka="demo"`, `data-demo-sertai`), `kawasan.json` lists `BlokSertai`.
  - _Requirements: R11_

## J27 — a demo button names its own template

- [x] 35. J27-1 skeleton: spec R12, design section, `templat` in the button settings, migration `0002_demo_templat` (one `ALTER TABLE ... ADD`), `cariTenanHidup` and the clone take the template key, `mula.ts` picks template and reuse by it, the sweep and the reset handle every owned template; tests in `tetapan.test.ts`, `mulaTenan.test.ts`, `mula.property.test.ts`, `bersih.test.ts`, `setSemula.test.ts`, `db/demo.test.ts`. Tick when the tests pass.
  - _Requirements: R12_
  - _Properties: J27-a, J27-b, J27-c, J27-d_
- [x] 36. J27-2 Tempah: third button "Try the haunted house" (`templat` in Tempah's `konfig.json`, `templat` list in `demoTempah`, `templatRumahHantu()` and its seed in the reset script, messages `demo.cubaRumahHantu` and the helper line `demo.cubaRumahHantuBantuan` in BM and EN; 7 more seed bookings; the clone keeps open-day order when one whole-day shift would land a booking on a closed day, `anjakanIkutHari`; e2e `laluan_juri.py` checks (d) and (g)).
  - _Requirements: R12_

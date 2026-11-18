# P8-6 — Tempah task 22: CSV export of the report (formula guard, download route, audit)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T11:00:21Z → 2026-11-18T11:36:42Z (rc 0), one run in the background.
- **Kiro session:** `~/.kiro/sessions/cli/5e00e957-d4b1-42f3-b018-ce7d266d6c74` (`scripts/kiro-sesi.sh "Task P8-6"` before `/usage`)
- **Credits:** **13.01** (`/usage` kiroween-26: 388.06 → 401.07 of 4000)
- **Kiro features used:** spec-driven task (task 22 ticked by Kiro; R13, correctness property P14 from `design.md`), custom agent
  `rangka`, agent hooks (40 `postToolUse` runs: vitest / i18n after each write, then the `stop` hook `i18n: OK`, `typecheck: OK`),
  allow-listed shell.
- **What the hooks caught:** the first whole-document round-trip property (P14) hit the 5 s vitest timeout three times on the
  shared host; Kiro gave that one test a 60 s budget (`numRuns` stays 200). The other hook failures are `Test timed out` in older DB
  property files and `laporan.test.ts` under load (0 assertion failures there), plus ONE real counterexample in an older file, not
  touched by this task: `servis/tempahan.property.test.ts` "P6 limits > rejects a request that breaks one limit…", seed
  `-122911645`, zone `Europe/London`, day `2027-10-13` + 342 days (a clock-change date): the service answers `masaTidakSah`
  (the P7-15 rule for a range across a clock change, D27) where the test expects `luarWaktuOperasi`. The generator, not this task,
  needs fixing — recorded as the next slice in the plan.
- **Files written by Kiro:**
  - `apps/tempah/src/domain/csv.ts` — `selCsv` (null → empty, numbers plain, text starting with `=`, `+`, `-`, `@`, tab or CR gets a
    leading `'`, then RFC 4180 quoting) and `janaCsv` (UTF-8 BOM, comma, CRLF). Tests: `csv.test.ts` (worked examples) and
    `csv.property.test.ts` (P14: never a dangerous first character, original text kept, whole document round-trips through
    `csv-parse/sync`).
  - `apps/tempah/src/domain/laporanCsv.ts` (+ test) — `barisCsvLaporan`: local date, start and end `HH:mm` via `bacaanTempatan`,
    sumber name and status label in the locale, title, booker; the test includes the New York spring-forward date.
  - `apps/tempah/src/servis/laporan.ts` — access check, period and zone reading moved into a shared `bacaDasar` (the report figures
    are unchanged); `eksportLaporan`: one org-scoped query of every tempahan that intersects the period (all statuses) joined to
    sumber and the booker's name, then one `laporan.eksport` audit row (`bilBaris`). Tests: `servis/eksport.test.ts` (statuses,
    other organisation, period edges, audit row, refusals write no audit, bad date).
  - `apps/tempah/src/app/[locale]/o/[slug]/laporan/csv/route.ts` — `GET` download: 403 with a translated plain-text body and no
    data / no audit for signed-out, non-member and non-pentadbir; success = `text/csv; charset=utf-8`, attachment file name from the
    message `namaFail` (ASCII only), `no-store`, `nosniff`. `src/proxy.ts` unchanged (its matcher passes this path).
  - `laporanPaparan.ts` `pautanCsv` (+ test); `page.tsx` + `laporan.module.css`: a plain `<a download>` styled as a secondary
    button under the table (hidden text with the period), a one-line note; hidden in the empty state.
  - `mesej/{ms,en}.json` `tempah.laporan.csv.*`; task 22 ticked in `.kiro/specs/tempah/tasks.md`.
- **Edited by Claude Code (orchestrator):** `apps/tempah/package.json` + `pnpm-lock.yaml` (devDependency `csv-parse` 7.0.3, MIT,
  installed before the session so the property test has an independent parser; D31); `e2e/tempah_csv.py` (new) and its hook-up in
  `e2e/tempah_laporan.py`; this log, `kredit.tsv`, D31. No product code.

## Checks run by Claude Code (orchestrator)
- Vitest (Node 22): `csv`, `csv.property`, `laporanCsv`, `laporanPaparan`, `servis/eksport`, `servis/laporan` — 6 files, 42/42.
  `pnpm -s typecheck` (rc 0), `pnpm -s lint` (353 files, no fixes), `semak-i18n` (0 problems).
- WebKit `--aliran laporan` (`~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/tempah-bar-geometri.py --db state/p6-demo.db
  --aliran laporan`): **34/34** (18 report checks as before + 16 CSV checks). Per face (iPhone 13 ms, 320 en): staf gets 403 with
  no e2e title in the body; the pentadbir's download is `tempahan-sk-cempaka-biru-2031-11-17-2031-11-23.csv` /
  `bookings-…csv`, starts with the BOM `efbbbf`, CRLF rows, header `Tarikh,Mula,Tamat,Sumber,Tajuk,Status,Ditempah oleh` /
  `Date,Start,End,Resource,Title,Status,Booked by`, the three e2e rows with `Diluluskan` / `Menunggu kelulusan` / `Ditolak`
  (`Approved` / `Waiting for approval` / `Rejected`), the approved row `2031-11-17,08:00,09:00` (opening time + 60 min from the
  stored settings), the title `=HYPERLINK("x","e2e-…-csv")` exported as `'=HYPERLINK(…)`, and exactly one new
  `laporan.eksport` audit row per download. No page overflow at 390 / 320 / 1440, no target under 44 px. Afterwards the demo DB
  holds 0 `e2e-` bookings and 0 export audit rows (the test removes its own).

## Prompt

The prompt text is kept verbatim below.

```text
Task P8-6 (Rangka): implement task 22 of `.kiro/specs/tempah/tasks.md` in `apps/tempah` — the CSV export half of requirement R13 and correctness property P14 from `.kiro/specs/tempah/design.md`. Read R13 in `requirements.md`, P14 and the module list in `design.md` (`domain/csv.ts`, `servis/laporan.ts` "report + CSV export", audit action `laporan.eksport`), and the existing report code before writing: `src/servis/laporan.ts`, `src/domain/penggunaan.ts`, `src/domain/laporanPaparan.ts`, `src/app/[locale]/o/[slug]/laporan/page.tsx` + `laporan.module.css`, `src/domain/waktu.ts` (`bacaanTempatan`), `src/servis/tempahan.ts` (how `catatAudit` is called). The end-to-end browser check is written by the orchestrator afterwards; do not write Playwright code. `csv-parse` 7.0.3 (MIT) is already installed as a devDependency of `apps/tempah` for tests only — do not add other packages.

What to build:
1. `src/domain/csv.ts` — pure, no DB, no clock reads, no Node-only APIs.
   - `selCsv(nilai: string | number | null): string`: `null` → empty cell. A number → its plain decimal text (never guarded). A string: if it starts with `=`, `+`, `-`, `@`, a tab or a carriage return, prefix a single quote `'` (OWASP CSV injection guidance) so the cell cannot run as a spreadsheet formula, the original text stays intact after the quote. Then RFC 4180 quoting: wrap in double quotes when the text contains `,`, `"`, `\n`, `\r` or starts/ends with a space, and double every `"` inside.
   - `janaCsv(kepala: string[], baris: (string | number | null)[][]): string`: a UTF-8 byte order mark `﻿` first (Excel opens UTF-8 correctly), comma separator, CRLF line endings, header row through the same guard, a final CRLF.
2. `src/domain/csv.property.test.ts` — P14: for all strings (`fc.string` plus variants prefixed with each of `=`, `+`, `-`, `@`, tab, CR, and strings containing commas, quotes and newlines) the produced cell never starts with `=`, `+`, `-`, `@`, tab or CR (after removing the optional surrounding quote); the original text is still present; and a whole document from `janaCsv` round-trips through `csv-parse/sync` `parse(…, { bom: true, relax_column_count: false })` to the same rows (cells equal the input, or `'` + input for guarded strings). Plus `src/domain/csv.test.ts` with worked examples (`=SUM(A1)`, `+60…`, `-1`, `@x`, a title with a comma and a quote, Malay text with non-ASCII characters, `null`, a number). `numRuns` 200; pure module, must be fast.
3. Export data in `src/servis/laporan.ts` (keep the file small; if it grows past ~200 lines, put the export in `src/servis/eksport.ts` and share the period / settings reading with `laporanPenggunaan` instead of copying it): `eksportLaporan(db, { organisasiId, aktorId, jenis, tarikh, mulaMinggu })` — same `pastikanIzin(…, "lihatLaporan")` and the same period as the report (reuse `tempohLaporan`, `julatHari`, `bacaTetapan`); ONE org-scoped query of every tempahan of this organisation that intersects the period (all statuses — the CSV has a status column), joined to sumber (both names) and to the booker's display name (`pengguna.name` in `@rangka/teras` schema; pentadbir is the only role with `lihatLaporan` and may see booker names, R10), ordered by start time then sumber. Each row returns `{ mula, tamat, nama_ms, nama_en, tajuk, status, penempah }`. After reading, append ONE audit entry with `catatAudit`: `tindakan: "laporan.eksport"`, `sasaran: "laporan:<jenis>:<dari>:<hingga>"`, `butiran: { jenis, dari, hingga, bilBaris }`. Errors exactly as `laporanPenggunaan` does (bad date → `ralat.tempah.tarikhTidakSah`, wrong role / non-member → `RalatAkses`). Tests in `src/servis/laporan.test.ts` (or `eksport.test.ts`) with the real test DB helpers already used there: rows of another organisation never appear, every status appears, a tempahan crossing the period edge is included, the audit row is written once with the right `bilBaris`, staf / pengguna / other-org member refused with `RalatAkses` and no audit row written.
4. Turning rows into CSV text: a pure function (e.g. `barisCsvLaporan` in `src/domain/laporanPaparan.ts` or a new `src/domain/laporanCsv.ts`) taking the rows, the zone, the locale and the translated header and status labels: columns date (local `YYYY-MM-DD`), start (local `HH:mm`), end (local `HH:mm`, and for a tempahan ending on a later local date keep the end time; the date column is the start date), sumber name in the user's locale, title, status label in the user's locale, booker. Local times via `bacaanTempatan` in `src/domain/waktu.ts` — do not re-implement zone maths. Unit test with a fixed zone including a clock-change date.
5. Download route `src/app/[locale]/o/[slug]/laporan/csv/route.ts` (`GET`): the same `?tempoh=minggu|bulan&tarikh=YYYY-MM-DD` parsing as the report page (`tempohDipilih`, `tarikhLaporanDipilih`, `tetapanLaporan`; invalid/missing → default, never a crash). Not signed in, not a member, or a role without `lihatLaporan` → status 403 with a short translated plain-text body and NO data, NO audit. Use `muatKonteksOrg(slug)` and `dapatDb()` from `@/lib/pelayan` the way the page does; locale from the route params (invalid locale → 404). Success → `200`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="<name>.csv"` where the name comes from a message with `{slug}`, `{dari}`, `{hingga}` placeholders (ASCII-safe: slug and ISO dates only), `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`. Make sure `src/proxy.ts` (next-intl) does not break this path; check its matcher.
6. Report screen: a "Download CSV" control on `laporan/page.tsx` for the period being shown — a plain `<a href=… download>` (NOT the next-intl `Link`, no prefetch) to the route above with the same `tempoh` and `tarikh`, styled as a secondary button from the existing tokens (≥ 44 px tall, visible focus ring), with an accessible name that includes the period (e.g. visually "Muat turun CSV" plus hidden text with the period range). Place it next to the period navigation or directly under the table so at 320 px it fits without page overflow and does not push the period navigation onto two rows. Hidden in the empty state (no sumber). A one-line note that the CSV lists every booking in the period with its status (the table counts approved ones only).
7. Texts: every new string in `apps/tempah/mesej/{ms,en}.json` under `tempah.laporan.csv.*` (button, hidden period text, note, column headers `tarikh`, `mula`, `tamat`, `sumber`, `tajuk`, `status`, `penempah`, file name pattern, 403 body). Status labels: reuse the existing `status.*` messages. Natural school Malay ("Muat turun CSV", "Tarikh", "Mula", "Tamat", "Sumber", "Tajuk", "Status", "Ditempah oleh"). `node scripts/semak-i18n.mjs` must pass. CSS tokens only, no raw hex, no `backdrop-filter`, no `filter: blur`.

Do NOT change `PapanTempah.tsx`, `BarTempah.tsx`, `tatal.ts`, `GridSlot.tsx` or `barTempah.module.css` (their geometry is locked by an e2e check). Do not change the report figures or the table.

When done: tick task 22 in `.kiro/specs/tempah/tasks.md` ONLY IF everything above is in place, run the vitest files you added or changed (`pnpm -s vitest run <files>`), `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`, and report the files you wrote and any check that failed. One allow-listed command per call (no `;`, `&&` or pipes).
```

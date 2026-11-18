# P8-1 — Tempah task 21: utilisation report (domain maths, service, report screen)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T08:45:35Z → 2026-11-18T09:30:33Z (rc 0), one run in the background. Host load average 11 → 136 → 6 during the run.
- **Kiro session:** `~/.kiro/sessions/cli/851288c2-d39e-4a31-ad3e-5eb5c9b1e428` (`scripts/kiro-sesi.sh "Task P8-1"` before `/usage`)
- **Credits:** **24.54** (`/usage` kiroween-26: 359.65 → 384.19 of 4000)
- **Kiro features used:** spec-driven task (task 21 ticked by Kiro; R13, correctness property P15 from `design.md`), custom agent
  `rangka`, agent hooks (51 `postToolUse` runs: vitest / i18n after each write, then the `stop` hook `i18n: OK`, `typecheck: OK`),
  allow-listed shell.
- **What the hooks caught:** Kiro's first P15 property file hit the 5 s vitest timeout (imports alone took > 150 s while the shared host
  was at load 136); Kiro narrowed the generated period to 1–14 days and set a 30 s budget per property, like the other zone property
  files (now ~9 s). Every other hook failure in the log (`P1`, `P2`, `P6`, `P8`, `P9`, `P12`, `tempahanBaca`, `izin`, and
  `laporan.test.ts` 4×) is `Test timed out` under that load — 0 assertion failures; the same files pass afterwards (checks below).
- **Files written by Kiro:**
  - `apps/tempah/src/domain/penggunaan.ts` — `hitungPenggunaan` (approved-only minutes cut at local midnight with `julatHari`;
    available minutes = real minutes between local opening and closing per date from `waktuOperasi`, closed day 0, a time in a clock
    gap counts from the next real minute; `peratus` one decimal or `null`), `tempohLaporan` (week from the configured first weekday,
    or calendar month), `tempohSebelum` / `tempohSelepas`; bad input returns `null`. Tests: `penggunaan.test.ts` (worked examples:
    midnight cut at the period edge, New York 2030-03-10 clock change, February of a leap year, all-closed week → `null`, week starts
    on other weekdays, a week across the new year) and `penggunaan.property.test.ts` (P15 with `arbZon`, `arbTarikh`,
    `arbWaktuOperasi`, `arbStatus`).
  - `apps/tempah/src/domain/laporanPaparan.ts` (+ test) — not asked for: query-string parsing, period links and the date/hour/percent
    formats, so the page holds no rules.
  - `apps/tempah/src/servis/laporan.ts` (+ test) — `laporanPenggunaan`: `pastikanIzin(…, "lihatLaporan")`, one org-scoped query of
    `diluluskan` tempahan intersecting the period, sumber in list order (an inactive one only when it has an approved booking in the
    period, marked inactive), total row. Tests: counts and total, names and order, status filter, period boundaries, org isolation,
    inactive sumber, staf / pengguna / other-org member refused with `RalatAkses`, error keys for a bad date / first weekday.
  - `apps/tempah/src/app/[locale]/o/[slug]/laporan/page.tsx` + `laporan.module.css` — Week / Month switch, previous / next period,
    semantic `<table>` with `<caption>`, `scope="col"` / `scope="row"`, `<tfoot>` total, right-aligned tabular figures, a thin
    `aria-hidden` bar under the percent, own scroll box (`tabindex=0`, labelled) with a sticky opaque sumber column, empty state, note
    "only approved bookings count; closed days add no available hours". Refusal panel for roles without `lihatLaporan`.
  - `apps/tempah/konfig.json` `tetapan.laporan` (`mulaMinggu`, `tempohLalai`) + fifth navigation item `laporan`
    (`perlu: "lihatLaporan"`); `src/konfig.ts` (+ test) `muatTetapanLaporan`; `tempah.laporan.*` + `tempah.tab.laporan` in
    `mesej/{ms,en}.json`; icon `carta` in `packages/ui/src/kerangka/namaIkon.ts`, `Ikon.tsx`, `Ikon.test.tsx`; task 21 ticked.
- **Edited by Claude Code (orchestrator):** `e2e/tempah_laporan.py` (new, `--aliran laporan`), its hook-up in
  `e2e/tempah-bar-geometri.py`, and in `e2e/tempah_staf.py` the rail item count now read from `konfig.json` instead of a literal 4
  (the rail went to five items); this log, `kredit.tsv`, D30. No product code. The phone layout fixes are Kiro sessions P8-2…P8-5.

## Checks run by Claude Code (orchestrator)
- Vitest (Node 22): `penggunaan`, `penggunaan.property`, `laporanPaparan`, `servis/laporan`, `konfig`, `navigasi`, `Ikon`,
  `NavRangka` — 8 files, 114/114. `pnpm -s typecheck`, `pnpm -s lint` (346 files), `semak-i18n` (0 problems), `pagar semak` LULUS.
- WebKit `--aliran laporan` (see P8-2 log for the final run 18/18): the figures are checked against an oracle computed in the script
  from the stored `waktuOperasi` (a week five years ahead, one approved 60 min and one pending 30 min e2e booking written straight
  into the DB): 1 booking, 1.0 h booked, 40.3 h available, 2.5 %. The first oracle used Python `round` (40.25 → 40.2) and was wrong;
  the app's half-up `Intl.NumberFormat` value 40.3 is right — the oracle now rounds half-up.

## Prompt

The prompt text is kept verbatim below.

```text
Task P8-1 (Rangka): implement task 21 of `.kiro/specs/tempah/tasks.md` in `apps/tempah` — requirement R13 (first half: the utilisation report; the CSV export is task 22 and is NOT part of this task) and correctness property P15 from `.kiro/specs/tempah/design.md`. Read R13 in `requirements.md`, P15 and the module list in `design.md`, `docs/REKA.md` (tables: numbers right-aligned, tabular figures) and the existing code before writing. The end-to-end browser script is written by the orchestrator afterwards; do not write Playwright code.

What to build:
1. `src/domain/penggunaan.ts` — pure, no DB, no clock reads. Inputs: the period as local dates `dari` .. `hingga` (inclusive, YYYY-MM-DD), the organisation zone `zonMasa`, `waktuOperasi` (the shape in `@rangka/teras` settings), the list of sumber (id) and the list of tempahan `{ sumberId, mula, tamat, status }` (UTC epoch ms, as stored). Output per sumber: `bil` (number of `diluluskan` tempahan that intersect the period), `minitDitempah` (sum of the intersections of `diluluskan` tempahan with the period, the period cut at LOCAL midnight of `dari` and local midnight after `hingga`; reuse `julatHari` / `tempatanKeUtc` from `src/domain/hari.ts` / `waktu.ts`, do not re-implement zone maths), `minitTersedia` (sum over each local date of the opening window of that weekday from `waktuOperasi` in REAL minutes — a closed day adds 0; a day with a clock change counts the real minutes between local open and close), and `peratus` (minitDitempah / minitTersedia × 100, rounded to one decimal; `null` when minitTersedia is 0 — never divide by zero, never NaN). Statuses other than `diluluskan` add nothing. Also a helper for the period itself: `tempohLaporan(jenis: "minggu" | "bulan", tarikh, mulaMinggu)` returning `{ dari, hingga }` (week = the 7 local dates starting on the configured first weekday that contain `tarikh`; month = first to last day of that calendar month) plus `tempohSebelum` / `tempohSelepas` for navigation. Invalid dates → `null`, never throw.
2. `src/domain/penggunaan.property.test.ts` — property P15 with the shared generators in `src/ujian/penjana.ts` (`arbZon`, `arbWaktuOperasi`, `arbStatus`, date ranges): used minutes equal the sum of intersections of `diluluskan` tempahan with the period; other statuses add nothing; closed days add no available minutes; utilisation is within 0–100 when every tempahan lies inside opening hours and tempahan of one sumber do not overlap. Plus `penggunaan.test.ts` with worked examples: a tempahan crossing local midnight at the period edge is cut; a zone with a clock change (e.g. America/New_York 2030-03-10) gives the real minutes; a month of February in a leap year; `peratus` null on an all-closed week. `numRuns` modest (50–100); this module is pure so tests must be fast.
3. `src/servis/laporan.ts` — `laporanPenggunaan(db, { orgId, pengguna/peranan as the other services take it }, { jenis, tarikh })`: enforces `lihatLaporan` from `src/domain/izin.ts` with `RalatAkses` exactly like the other services (see `src/servis/akses.ts`), reads the organisation settings (zone, waktuOperasi, first weekday), all sumber of THIS organisation (active ones, plus inactive ones only if they have a `diluluskan` tempahan in the period), and the tempahan of this organisation that intersect the period (one query, scoped by `orgId` — R1 isolation), then calls the pure domain. Returns rows with the sumber name in both languages and the type key, sorted like the sumber list elsewhere, plus a total row (sum of bil, sum of minutes, overall peratus). `src/servis/laporan.test.ts` against the real test DB helpers already used by `tempahanBaca.test.ts`: org isolation (another org's tempahan never counted), status filter, guru/staf refused with `RalatAkses`.
4. Configuration (no literals in code): in `apps/tempah/konfig.json` under `tetapan` add `laporan: { mulaMinggu: 1, tempohLalai: "minggu" }` (1 = Monday, ISO numbering), validated in `src/konfig.ts` with zod (+ the existing konfig test style — do not assert the config's own values). Add a fifth navigation item `{ "kunci": "laporan", "laluan": "/laporan", "ikon": "carta", "perlu": "lihatLaporan" }` placed before `tetapan`. Add the icon `carta` (simple bar chart: three vertical bars on a baseline, 24 px viewBox, stroke only, currentColor, same style as the others) to `packages/ui/src/kerangka/namaIkon.ts` + `Ikon.tsx`, extend `Ikon.test.tsx`. Five items on the phone bottom bar at 320 px must not overflow (labels ellipsis); check `nav.module.css` handles five items.
5. Screen `src/app/[locale]/o/[slug]/laporan/page.tsx` (server component, same layout/permission pattern as `tetapan/page.tsx` and `kelulusan/page.tsx`; a role without `lihatLaporan` sees the shared refusal panel `PanelTiadaAkses`, no figures). Query string `?tempoh=minggu|bulan&tarikh=YYYY-MM-DD` (invalid or missing → configured default and today in the org zone, never a crash). Page: one `h1`; a period switch Week / Month (links, `aria-current` on the active one, ≥ 44 px targets); previous / next period links with the period shown as a local date range in the user's locale (`Intl.DateTimeFormat`, e.g. "16–22 Nov 2026"); a table (reuse the `Jadual` component from `@rangka/ui` if it fits; otherwise a semantic `<table>` with `<caption>` and `scope="col"` headers) with columns: sumber, approved bookings, booked hours, available hours, utilisation %; numbers right-aligned with `font-variant-numeric: tabular-nums`; hours shown with one decimal formatted by the locale (`Intl.NumberFormat`), percent "—" when null; a total row in `<tfoot>`. The utilisation cell also gets a thin horizontal bar (a plain div whose width is the percent, token colours only, `aria-hidden`, the number stays the accessible value). On a 320 px phone the table must not cause page overflow: wrap it in a container that scrolls horizontally on its own (`overflow-x: auto`, focusable with `tabindex=0` and an accessible label) and keep the sumber column readable. Empty state when the organisation has no sumber (text + link to settings for pentadbir). A short note under the table: only approved bookings count; closed days add no available hours.
6. Texts: every new string in `apps/tempah/mesej/{ms,en}.json` under `tempah.laporan.*` and `tempah.tab.laporan` (identical keys, ICU plural-safe where a count appears); `node scripts/semak-i18n.mjs` must pass. Malay text in natural school Malay ("Laporan penggunaan", "Minggu", "Bulan", "Tempahan diluluskan", "Jam ditempah", "Jam tersedia", "Penggunaan"). CSS tokens only (see `packages/ui` tokens), no raw hex, no `backdrop-filter`, no `filter: blur`. CSS in a `laporan.module.css` next to the page.

Do NOT change `PapanTempah.tsx`, `BarTempah.tsx`, `tatal.ts`, `GridSlot.tsx` or `barTempah.module.css` (their geometry is locked by an e2e check).

When done: tick task 21 in `.kiro/specs/tempah/tasks.md` ONLY IF everything above is in place, run the vitest files you added or changed (`pnpm -s vitest run <files>`), `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`, and report the files you wrote and any check that failed. One allow-listed command per call (no `;`, `&&` or pipes).
```

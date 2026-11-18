# P7-17 — review fixes for task 19: shared refusal panel, P12 generator, form alignment, BM quotes, inactive rows

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T06:03:21Z → 2026-11-18T06:18:47Z (rc 0)
- **Kiro session:** `~/.kiro/sessions/cli/e12fbb65-5f9f-4aef-abfb-9c57cfe06396` (`scripts/kiro-sesi.sh "Task P7-17"` before `/usage`)
- **Credits:** **2.62** (`/usage` kiroween-26: 346.07 → 348.69 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (15 `postToolUse` lines + the `stop` hook: `i18n: OK`, `typecheck: OK`),
  allow-listed shell.
- **Files written by Kiro:** new `apps/tempah/src/kerangka/PanelTiadaAkses.tsx`; changed `app/[locale]/o/[slug]/kelulusan/page.tsx`,
  `tetapan/page.tsx` (both use the panel), `servis/tetapan.property.test.ts` (P12 adds the org's in-use types to each generated
  settings change; assertion and `numRuns` unchanged), `komponen/peraturan.module.css` (number inputs aligned with `align-items: end`,
  `max-width: 12ch` from 640 px; Remove on the type row from 640 px), `komponen/BarisSumber.tsx` + `sumberTetapan.module.css`
  (inactive row values in `--lembut`), `mesej/ms.json` (“…” quotes).
- **Edited by Claude Code (orchestrator):** see P7-16. No product code.

## Checks run by Claude Code (orchestrator)
- `pagar semak` LULUS; `typecheck`, `lint` (335 files), `semak-i18n` (0 problems) pass.
- Vitest projects `@rangka/tempah` + `@rangka/laman`: **42 files, 453 tests pass** (`--testTimeout=120000`, 81 s).
- WebKit against `next dev` Tempah (:3106) on the demo DB, through `~/ops/autopilot/bin/ujian-pelayar.sh`:
  - `--aliran tetapan` → **rc 0, 22 checks, 0 failed** (123 s): iPhone 13 (ms) 390/390 and 320 (en) 320/320, 1440 1440/1440, no
    button under 44 px; staf refused ("Untuk pentadbir sahaja" / "Administrators only", no form); slot 7 → "Panjang slot mestilah nombor
    bulat positif yang membahagi 60 atau gandaan 60 minit." under the field; removing "Bilik"/"Room" (in use) → "Jenis “Bilik” masih
    digunakan oleh sumber; …", stored settings byte-identical; sumber `e2e-<run>-sumber-*` added, deactivated, absent from the grid;
    2 sumber deleted afterwards.
  - `--aliran geometri` → **rc 0, 22 checks, 0 failed** (159 s) with four tabs; e.g. iPhone 13 clash row 1: cell 306.6–436.5, panel
    top 444.4; 8 bookings deleted. `--aliran kelulusan` → **rc 0, 16 checks, 0 failed** (121 s); 6 bookings deleted.
  - One earlier combined run (`--aliran semua` under `timeout 590`) was killed by the timeout before its cleanup and reported 2 false
    failures: the test sumber name `e2e-<run>-iphone13-ms` was a prefix of the approval flow's booking titles on the same grid. Fixed in
    the script (sumber names `e2e-<run>-sumber-*`; SIGTERM now exits through the cleanup); the 13 bookings and 2 sumber that run left
    in `state/p6-demo.db` were deleted by hand (with their audit rows).
- Laman (:3105, iPhone 13, pentadbir): the settings page shows "Peraturan tempahan dan senarai sumber ditetapkan dalam Tempah. Buka
  tetapan Tempah" linking to `https://tempah-rangka.sasateguh.com/ms/o/sk-cempaka-biru/tetapan`; 390/390.

## Prompt

The prompt text is kept verbatim below.

```text
Task P7-17 (Rangka): review fixes for task 19 (Tempah settings screen, done in P7-16) in `apps/tempah`. Measured by the orchestrator in WebKit (iPhone 13, 320 px, 1440 px) and with the repo's gates. Do NOT touch the day grid booking bar files (`komponen/PapanTempah.tsx`, `BarTempah.tsx`, `barTempah.module.css`, `tatal.ts`, `GridSlot.tsx`, `gridSlot.module.css`), do not change the services' behaviour, and do not start task 20.

1. Duplicate-code gate (pagar) fails: the "administrators only" refusal block (`<main className={a.lajur}>{tab}<GarisUkur …/><h1 id="tajuk-tiada-akses" …>…</h1><div className={s.panel} role="alert" …><p …>…</p></div></main>`) is now repeated in `app/[locale]/o/[slug]/kelulusan/page.tsx` and `tetapan/page.tsx`. Move it into ONE shared server component (e.g. `src/kerangka/PanelTiadaAkses.tsx` taking the tab node, the measure-line label, the title and the text) and use it in both pages, so no block of 12+ lines is repeated. Keep the same markup, ids, roles and styles (the e2e checks read the title text and expect no form or input).
2. Property test P12 (`src/servis/tetapan.property.test.ts`, "leaves mula, tamat and status unchanged after any valid Tempah settings or zone change") is now red with the new in-use rule: counterexample — the org's sumber have type `"0"` and the generated new settings only list type `"1"`, so `simpanTetapanTempah` correctly refuses with `jenisDigunakan` and the test's `expect(hasil.ok).toBe(true)` fails. The rule is right; the test's generated change must stay valid under it: before saving, add to the generated `jenisSumber` every type that the org's sumber currently use and that the generated list lacks (keep the generated labels for the others), so the property still covers any valid settings change. Do not weaken the assertion and do not lower `numRuns`. Also check `tetapan.test.ts` for the same pattern (the hook reported "writes no row and no audit entry when nothing changed" and "keeps organisations apart" failing during P7-16; if they pass now, leave them).
3. 1440 px: in the booking rules form the three number fields sit side by side, but "Maximum booking length (minutes)" wraps to two lines, so its input sits 12 px lower than the other two inputs. Align the three inputs on one line (e.g. the row's grid `align-items: end`, or labels that reserve the same height) and give number inputs a sensible width on wide screens (not stretched; about 12ch is enough). At 320/390 they stay one per row, full width.
4. Resource type rows at ≥ 640 px: put the Remove button on the same line as the two label inputs, aligned with the inputs' bottom edge (not on its own line below the pair). At narrow widths it can stay below. Keep the 44 px target and the `aria-label` "Remove type {nama}".
5. BM typography: `ralat.tempah.tetapan.jenisDigunakan` in `mesej/ms.json` uses „Bilik” (German low-high quotes). Malay uses the same curly quotes as English: “Bilik”. Fix that string (and any other new `ms` string with „).
6. Inactive sumber rows: besides the "Tidak aktif" / "Inactive" text badge, show the row's names and details in the muted text token (the one used for secondary text, e.g. `--dakwat-2` or `--lembut` — check `packages/ui` tokens) so an inactive row reads as set aside at a glance. Text stays, colour is only support. Tokens only.

After the fixes run: the vitest files `src/servis/tetapan.property.test.ts`, `src/servis/tetapan.test.ts`, `src/servis/tetapanBorang.test.ts`, `src/servis/tetapanJenis.test.ts`, `src/domain/borangTetapan.test.ts`, then `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`. One allow-listed command per call (no `;`, `&&` or pipes). Report the files you changed.
```

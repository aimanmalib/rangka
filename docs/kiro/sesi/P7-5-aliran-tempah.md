# P7-5 — Tempah task 17: booking flow on the day grid (select, confirm, conflict)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T19:30:20Z → 2026-11-17T20:01:00Z, one run (started in the background, so the orchestrator's 10-minute tool limit did not cut it)
- **Kiro session:** `~/.kiro/sessions/cli/d3727953-4d9a-4952-a2f1-441950db2d6f` (found with `scripts/kiro-sesi.sh "Task P7-5"` before `/usage`)
- **Credits:** **23.32** (`/usage` kiroween-26: 243.46 → 266.78 of 4000)
- **Kiro features used:** spec-driven task (task 17 ticked by Kiro; R6, R7, R8, R10, R11), custom agent `rangka`, agent hooks
  (`postToolUse` vitest/i18n after each write — 47 hook lines; `stop` i18n + typecheck OK), allow-listed shell.
- **What the hooks caught:** at 19:34 the vitest hook failed `src/konfig.test.ts` with a `ZodError`: Kiro had added
  `tetapan.borang` to `konfig.json` before the schema in `konfig.ts`; the next write fixed it and the hook went green. Later
  "problems" lines in the hook log are 5-second test timeouts in older DB property tests while the shared host was at load 15–23;
  the same files pass when run alone (see checks).
- **Files written by Kiro:**
  - New: `apps/tempah/src/domain/pilihan.ts` (+ `pilihan.test.ts`, `pilihan.property.test.ts`: any selection is a contiguous run of
    free slots in one column), `apps/tempah/src/domain/borang.ts` (+ test; shape check of the untrusted body),
    `apps/tempah/src/servis/tempahanBorang.ts` (+ test with DB fixtures: invalid input refused before the service, pengguna refused,
    clash returns `bertindih` with local times), `apps/tempah/src/app/[locale]/o/[slug]/tindakan.ts` (server action; reads the session
    with `muatKonteksOrg`), `apps/tempah/src/komponen/{PapanTempah.tsx,BarTempah.tsx,barTempah.module.css,teksGrid.ts}`.
  - Changed: `apps/tempah/src/komponen/{GridSlot.tsx,gridSlot.module.css}` (free cells become buttons only when the role may book;
    selected = `--pensel` + "Selected"/"Dipilih" text, clash = `--semak` + "Clash"/"Bertindih" text), `apps/tempah/src/domain/paparan.ts`
    (+ test; rows carry slot instants and minutes), `apps/tempah/src/app/[locale]/o/[slug]/page.tsx`, `apps/tempah/src/konfig.ts`,
    `apps/tempah/konfig.json` (`tetapan.borang.panjangTajukMaks`), `apps/tempah/mesej/{ms,en}.json`, `.kiro/specs/tempah/tasks.md`.
- **Edited by Claude Code (orchestrator):** this log, `kredit.tsv`, D23 in `docs/02-DECISIONS.md`. No product code.

## What Kiro reported
- Tapping inside a multi-slot selection restarts it at that cell; extending works from outside the range. A slot dropped by a clock
  change breaks contiguity.
- The confirm button is disabled while any selected cell is taken or clashing (retrying would only fail again).
- Only a success or a clash revalidates the grid. Clash times are formatted on the server in the organisation zone; no booker data
  is sent with the clash.
- A pengguna gets the grid without the `interaksi` prop: the same spans as before, no buttons.

## Checks run by Claude Code (orchestrator)
- `vitest --project @rangka/tempah`: 33 files, 302 passed (69 s with `--testTimeout=60000`; the new and changed files alone: 6 files, 67 tests); `typecheck`, `lint`, `semak-i18n` (0 problems), `pagar semak` LULUS.
- `next dev` Tempah (3106) on the demo DB, WebKit through the real sign-in form, date 19 Nov (`state/tangkap/p75.py`):
  staf on iPhone 13 taps two slots in one column → the bar reads "Tempah Bilik Mesyuarat, 11:00–12:00", confirm → "Tempahan dihantar
  untuk kelulusan." (approval is on in the demo settings). Clash: staf selects 12:30, pentadbir (1440, EN) books the same slot first,
  staf confirms → "Slot ini sudah ditempah (12:30 hingga 13:00). Pilih masa lain.", the cell shows "Bertindih" on `--semak`, confirm
  disabled. Pengguna at 320 px: 0 booking buttons. `scrollWidth == clientWidth` on every shot.
- Seen and sent back to Kiro (P7-6): the clear button broke inside the word on a phone ("Kosongk|an"); the time range split over two lines.

## Prompt

```text
Task P7-5 (Rangka): implement task 17 of `.kiro/specs/tempah/tasks.md` — the booking flow on the Tempah day grid. Requirements R6, R7, R8 (selection, single confirm action, conflict marking), R10 (only roles with `kebenaran.buatTempahan` see the controls; the server still enforces), R11 (phone). Tasks 14–16 are done: `muatKonteksOrg` gives the org, the member and the role; `domain/izin.ts` gives `kebenaran`; `servis/tempahan.ts` `buatTempahan` already does the atomic overlap check and returns typed errors (`ralat.tempah.*`, `bertindih` with the clashing range). Do not start task 18 (approval screens), 19 or 20.

What to build in `apps/tempah`:
1. Selection on the grid (client component, small): when `kebenaran.buatTempahan` is true, every free cell (`bebas`) in the grid is a real `<button>` (≥ 44 px tall, visible `--pensel` focus ring, accessible name = sumber + local time). First tap selects a slot; a second tap on a free cell in the SAME sumber column extends the selection to a contiguous range of free slots (tapping a taken cell, another column or a non-contiguous range starts a new selection; tapping the only selected slot clears it). Selected cells use the selection style from REKA.md/K1 (`--pensel` highlight) AND a text label (never colour alone). Pure helpers for the range logic (start/extend/clear, contiguity, which slots are free) go in `src/domain/` with unit tests; no clock reads in domain code. For a pengguna (no `buatTempahan`) the grid stays exactly as today (spans, no buttons).
2. One confirm action: once a range is selected, a single sticky action bar (stays reachable without scrolling to the page end, R11; sits at the bottom of the viewport on phones, inside the 960 px content on wide screens) shows the sumber name and the range in local time from the grid's own slot labels, e.g. "Book Makmal Sains 1, 08:00–09:00", an optional short title input (max length from a constant in a settings/config module, not hard-coded in JSX), the confirm button and a clear button. Booking = at most 4 taps from the grid (tap, tap, confirm).
3. A server action (`src/app/[locale]/o/[slug]/tindakan.ts` or similar) that reads the session itself with `muatKonteksOrg(slug)` (never trusts a role or user id from the client), validates the inputs (date string, integer slot minutes, sumber id, title length), calls `buatTempahan` with `aktorId` = the signed-in user, and returns a serialisable result: success with the new status (`menunggu` vs `diluluskan`) or the error key + values. On success revalidate the grid path and show a translated notice ("Booked" vs "Sent for approval") in an `aria-live` region; the selection clears.
4. Conflict (R8): when the result is `ralat.tempah.bertindih` (someone booked it first), keep the selection, mark those cells with the conflict style using `--semak` plus a text label (e.g. "Clash"), show the translated conflict message (times in the org zone, formatted like the grid labels; no booker name for a pengguna), and refresh the grid data so the newly taken cells appear. Other errors (past, too long, days ahead, closed) show their translated message, limits taken from settings by the service.
5. Texts: every new string in `apps/tempah/mesej/{ms,en}.json` (identical keys, natural BM), no text in code. CSS in the existing `gridSlot.module.css` or a new small module, tokens only (no raw hex, no new colours; if a token is missing add it to the shared tokens), no `backdrop-filter`, no `filter: blur`, motion only on the chosen-slot transition and none under `prefers-reduced-motion`. No horizontal page overflow at 320 px.

Tests (vitest):
- Unit tests for the selection domain helpers (start, extend in same column, reset on other column / taken cell / gap, clear) — a small fast-check property: any selection the helper returns is a contiguous run of free slots in one column.
- Server action / input validation test: invalid inputs are refused before calling the service; a pengguna gets the translated access error; a conflict returns `bertindih` with the range. Use the fixtures in `src/ujian/fixture.ts`; never assert seed values or default setting numbers.
- DB tests keep `numRuns` small and set an explicit `timeout`.

Rules: import from packages, never copy code between apps (duplicate-code gate). Every file under 300 lines (split if needed). Shell: one allow-listed command per call, no `;`, `&&` or pipes; `biome --write` is not allowed, fix formatting by editing. Run `pnpm -s vitest run --project @rangka/tempah`, `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`; fix until all pass. Tick task 17 in `tasks.md` when they pass. List every file you created or changed, and any file that is now unused (you cannot delete files).
```

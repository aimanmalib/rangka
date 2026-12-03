# J17-2 — tempah: a demo copy puts day 0 of the template on the day the grid opens on

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-03T04:32:56Z → 04:47:47Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/579a8c26-621b-4f0c-ae41-7c10096ec287` (`scripts/kiro-sesi.sh "Task J17-2 — tempah: a demo copy puts day 0"`).
- **Credits:** **11.87** metered in the session file (25 entries); session J19-2 ran at the same time in another worktree.
- **Kiro features used:** custom agent `rangka`; steering; specs (`.kiro/specs/demo`, `.kiro/specs/tempah`); `postToolUse` hook
  (18 runs) and `stop` hook.
- **Why:** measured by the orchestrator after J17-1 (e2e on the test clock): a copy made on Friday at 23:30 Malaysia time opened on
  Monday, as J17-1 intends, but Monday held 1 booking. The clone put day 0 of the template on the first open date ON OR AFTER the
  copy's local date, so on an open day after its last slot day 0 landed on a day whose slots had all passed (Friday), day 1 on a
  closed Saturday, and Monday got the template's day-3 rows.
- **Prompt (summary):** a copy's day 0 is the same date the day grid opens on for a visitor without `?tarikh` at the copy's
  creation instant; reuse the J17-1 rule, do not write a second one; state the rule in the demo spec; tests for before and after
  the last slot, Friday after hours, Saturday, and a property for any instant. Full prompt: `state/kiro/J17-2-prompt.txt`
  (git-ignored).
- **Files written by Kiro:** `apps/tempah/src/domain/paparan.ts` (new `tarikhGridDibuka`: today's slots from `janaSlot`, then
  `tarikhAwal`; the one place this rule is computed), `apps/tempah/src/app/[locale]/o/[slug]/page.tsx` (calls it),
  `apps/tempah/src/demo/klon.ts` (reads the template's opening hours and Tempah settings and anchors both shift branches on that
  date), `apps/tempah/src/demo/klon.test.ts`, `klon.property.test.ts`, `apps/tempah/src/domain/paparan.awal.test.ts`,
  `.kiro/specs/demo/requirements.md` (R2) and `design.md` (shift paragraph), `.kiro/specs/tempah/tasks.md` (task 26, ticked).
- **Kiro's report, checked:** `vitest run apps/tempah` 57 files, 548 tests passed; typecheck passed; lint red only on git-ignored
  files under `state/` and `video/work/`. Checked: `npx biome check` on the files it touched found an import order and one long
  line in `paparan.ts`, fixed with `--write` by the orchestrator. A full Tempah run by the orchestrator then failed ONE property
  (`klon.property.test.ts` D2/D3) on a random seed: its test helper still used the old day-0 rule. Fixed by Kiro in J17-3.

## Hook output (KAIT_LOG, first and last lines)

```
2026-12-03T04:41:14.068Z selepas-tulis apps/tempah/src/domain/paparan.ts [kait] vitest apps/tempah: OK
2026-12-03T04:48:56.616Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

The hook ran 18 times after writes; 8 runs reported problems while the clone and its tests were half changed.

## Checks run by Claude Code (orchestrator)

- Sabotage control: `klon.ts` made to anchor on the plain local date again → `vitest run apps/tempah/src/demo/klon` 5 failed /
  12 passed (the J17-2 property, the every-weekday example, Friday after hours, after the last slot, the no-booking fallback);
  restored → the same files pass.
- `e2e/laluan_juri.py --lompat tempah.grid.lompatSlotBerlalu` on the test clock Friday 4 Dec 23:30 Malaysia time, local dev
  server, WebKit iPhone 13 and 1440, BM and EN: the grid opens on Monday with the line, 101 Free cells, 3 bookings with 1 waiting,
  and "reset twice = same state": 13 of 13 LULUS (before J17-2 the same run had 1 booking and failed 4 checks).

## Edited by Claude Code (orchestrator)

- `npx biome check --write apps/tempah/src/domain/paparan.ts` (import order, one line wrapped). The prompt, this log, the
  `kredit.tsv` row.

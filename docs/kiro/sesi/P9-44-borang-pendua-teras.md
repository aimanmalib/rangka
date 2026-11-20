# P9-44 — Hadir task 27, part A fix: one shared reader for labelled type rows (pagar duplicates)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-20T02:59:31Z → 03:05:19Z, rc 0 (host load average 40–60 during the run)
- **Kiro session:** `~/.kiro/sessions/cli/f4a4188c-7694-4cf0-83bb-c02a941dcadb` (`scripts/kiro-sesi.sh "Task P9-44"`)
- **Credits:** **5.20** (`/usage` kiroween-26: 957.78 → 962.98 of 4000)
- **Kiro features used:** spec-driven refactor for `.kiro/specs/hadir/tasks.md` task 27 (R1: shared code lives in packages), custom agent
  `rangka` with steering files; agent hook `postToolUse` on each write (its leftover vitest runs were stopped by the orchestrator by PID).
- **Prompt (summary; full text in the session transcript):** after P9-43 `pagar semak` failed with duplicate blocks between apps
  (`domain/borangTetapan.ts` 17 lines, `servis/tetapanBorang.ts` 10 lines, Tempah ↔ Hadir); the orchestrator measured the matching line
  ranges and asked Kiro to move the type-row reader, the error dedupe and the "no access" result into `@rangka/teras`, behaviour unchanged,
  each app keeping its own error keys and field name, with unit tests.
- **Files written by Kiro:** `packages/teras/src/{borang.ts,borang.test.ts,borangAkses.ts,index.ts,pelayan.ts}`,
  `apps/tempah/src/domain/borangTetapan.ts`, `apps/tempah/src/servis/tetapanBorang.ts`, `apps/hadir/src/domain/borangTetapan.ts`,
  `apps/hadir/src/servis/tetapanBorang.ts`.
- **Kiro's choices (its report):** `bacaBarisBerlabel(badan, p)` (row fields, field name, limits and error keys from the caller; empty-label
  check only when the caller passes its key — Hadir does, Tempah leaves it to its schema); `ralatUnik` (was `tanpaUlang`) and
  `ralatTiadaAkses()` in `borang.ts`; `jagaAkses(kerja)` in a new `borangAkses.ts` exported from `@rangka/teras/pelayan` (server-only,
  it imports `RalatAkses`); all three Tempah form actions and the Hadir one use it. `jagaAkses` has no direct unit test — both apps'
  settings-form tests reach it through the `RalatAkses` path.
- **Edited by Claude Code (orchestrator):** `biome check --write` on `apps/tempah/src/domain/borangTetapan.ts` and
  `packages/teras/src/borang.test.ts` (import order and line wrapping only). Wrote the prompt, this log and the `kredit.tsv` line.

## Checks run by Claude Code (orchestrator), Node 22.23.5
- `pagar semak`: GAGAL (4 duplicate entries, P9-43 tree) → **LULUS**.
- `tsc --noEmit`: apps/hadir, apps/tempah, packages/teras rc 0; `biome check` on the 21 changed files: clean after the format fix.
- vitest (14 files: teras `borang.test.ts`; Tempah `borangTetapan*`, `servis/tetapan*`, `servis/sumber*`; Hadir `borangTetapan.test.ts`,
  `servis/tetapanBorang.test.ts`, `servis/tetapan*`, `mesej.test.ts`, `konfig.test.ts`): **261/261**.

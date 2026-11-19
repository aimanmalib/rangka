# P9-23 — Hadir task 17: property tests, concurrency group

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Session (UTC):** 2026-11-19T03:49:12Z → 03:58:17Z (rc 0)
- **Kiro session:** `~/.kiro/sessions/cli/3e780104-39ea-482e-8983-0573a9448676` (`scripts/kiro-sesi.sh "Task P9-23"`)
- **Credits:** **4.91** (`/usage` kiroween-26: 647.95 → 652.86 of 4000)
- **Kiro features used:** custom agent `rangka`; spec-driven task (`.kiro/specs/hadir/tasks.md` task 17; design "Correctness
  properties" P5 and P7; requirements R6, R7); steering files as resources; agent hook `postToolUse` (vitest of the package on each
  source write); allow-listed shell (`pnpm -s vitest run …`, `pnpm -s typecheck`, `pnpm -s lint`).
- **Prompt (summary; full text in the transcript):** "Task P9-23": write `apps/hadir/src/servis/serentak.property.test.ts` for P5
  and P7 exactly as design.md states them. Each run: fresh temp folder, file DB migrated with teras + Hadir, TWO `sambungDb`
  connections, closed and removed in `finally`. P5: N 2–8 readers (`bacaDenyut` and the check-in path's `pastikanKod`, mixed,
  alternating connections, one explicit `sekarang`) of a window with no stored kod all get one kod; one row for (sesi, window); busy
  results counted, at least one kod. P7: one member checks in N times at once with a valid kod; one `kehadiran` row, every result
  `ok`/`sudahHadir` (or busy, ≤ N−1) with the stored `pada`, one audit row, no `cubaan_kod` row. `numRuns` 5–10, 180 s timeout, no
  default numbers asserted, no `Math.random`/`Date.now`; do not change services, report counterexamples instead of weakening.
- **Files written by Kiro:** `apps/hadir/src/servis/serentak.property.test.ts` (193 lines),
  `apps/hadir/src/ujian/dbFailUjian.ts` (`denganDuaSambungan`, 30 lines); task 17 ticked. No service file changed.
- **Kiro's interpretations (its report):** sesi rows come from `masukkanSesi` with clamped generated settings (`arbSetelanDb`)
  rather than `bukaSesi`, which needs a sesi type present in the saved settings; the same six values are copied. Window `n` 0–5 with
  an offset inside it; the sesi is long enough for 8 windows. Each reader gets its own seeded `acak` (`binaAcak(benih + i)`) so a
  lost race shows as different kods. `bacaDenyut` does not catch busy errors itself, so the test maps thrown busy errors
  (`adalahRalatSibuk`) to a counted busy result. P7 also asserts exactly one result with `sudahHadir: false` (follows from one audit
  row) and that the sesi is still `dibuka`. `numRuns: 8`.
- **Kiro tool denials:** `pnpm -s exec biome check <files>` is not on the agent's allow-list (denied). `pnpm -s lint` fails only on
  untracked Lighthouse output under `state/lh/out/` (not repo files).
- **Edited by Claude Code (orchestrator):** none in product or test code. Wrote the prompt, this log, the `kredit.tsv` line and D53.

## Checks run by Claude Code (orchestrator), Node 22
- `pnpm -s vitest run apps/hadir/src/servis/serentak.property.test.ts`: 2/2 (Kiro: 59.9 s wall, 26.6 s tests).
- `biome check` on both new files: clean. `pnpm -s typecheck` rc 0. `pagar semak` LULUS. `legasi semak --lintas --kandidat` on both
  new files, `tasks.md` and this log: LULUS.
- Sabotage (temporary edits, each restored with `git checkout`; script `state/kiro/sabotaj-P923.sh`, not committed):
  original = 2 passed; S1 `pastikanKod` without the in-transaction re-read, returning its own draw → P5 red;
  S2 `sambungDb` without the per-file write queue (D18) → P5 and P7 red; S3 already-marked branch returns `pada + 1` → P7 red;
  S4 no already-marked check and no `ON CONFLICT` on the `kehadiran` insert → P7 red.

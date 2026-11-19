# P9-21 — Hadir task 15: property tests, domain group

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Session (UTC):** 2026-11-19T01:17:40Z → 01:33:18Z (rc 0)
- **Kiro session:** `~/.kiro/sessions/cli/a8e40ef5-d0ea-4b42-9683-587b20ebd156` (`scripts/kiro-sesi.sh "Task P9-21"`)
- **Credits:** **9.30** (`/usage` kiroween-26: 600.06 → 609.36 of 4000)
- **Kiro features used:** custom agent `rangka`; spec-driven task (`.kiro/specs/hadir/tasks.md` task 15; design "Correctness
  properties" P1, P2, P3, P4, P10; requirements R4, R5, R6, R7, R13); steering files as resources; agent hook `postToolUse`
  (vitest of the package on each source write); allow-listed shell (`pnpm -s vitest run …`, `pnpm -s typecheck`, `pnpm -s lint`).
- **Prompt (summary; full text in the transcript):** "Task P9-21": write `tetingkap.property.test.ts` (P3 with an independent
  integer oracle, monotonic, +1 per edge, window bounds, `bakiMs` range, zone independence across `peralihanJamUjian`; P1/P2 on a
  map of stored codes filled with `janaKod` and the neighbour rule, acceptance = `tetingkapDiterima` × `padanKod`),
  `kod.property.test.ts` (P4: length, digits, leading zeros, never in `elak`, no equal adjacent codes for any creation order; the
  neighbour rule may be extracted to a pure helper used by `pastikanKod`), `kiraan.property.test.ts` (P10); default `numRuns`, no
  default numbers asserted, no DB, no clock, no `Math.random`; report a counterexample instead of weakening a property.
- **Files written by Kiro:** `apps/hadir/src/domain/{tetingkap,kod,kiraan}.property.test.ts`; `apps/hadir/src/domain/kod.ts`
  (`kodJiran`); `apps/hadir/src/servis/kod.ts` (uses `kodJiran`, selects `tetingkap` with `kod`); task 15 ticked.
- **Kiro's interpretations (its report):** P1 holds as written only for adjacent windows (a code of n−2 may equal n's by chance),
  so the test asserts the accepted window list is `[n]` or `[n, n−1]` and that a code outside it passes only when equal to an
  accepted window's code; n+1, and n−1 with grace 0, can never pass. The P1/P2 model always holds windows 0…n (sometimes n+1),
  so "no row for n−1" is not exercised here (service group, task 16). P3 oracle uses BigInt division. Both slow files set
  `vi.setConfig({ testTimeout: 30_000 })` (a loaded host hit the 5 s default); `numRuns` is not overridden.
- **Kiro tool denials:** `pnpm -s exec biome check` is not on the agent's allow-list (denied three times); Kiro formatted by hand and
  ran `pnpm -s lint`, which fails only on untracked Lighthouse output under `state/lh/out/` (not repo files).
- **Edited by Claude Code (orchestrator):** none in product code. Wrote the prompt, this log, the `kredit.tsv` line and D51.

## Checks run by Claude Code (orchestrator), Node 22
- vitest `apps/hadir/src/domain` 94/94; with `apps/hadir/src/servis/kod` + `servis/daftarMasuk` 128/128.
- `pnpm -s typecheck` rc 0. `biome check apps/hadir/src`: 73 files, clean. `pagar semak` LULUS.
- Sabotage (temporary edits, each restored, then 94/94 again): `tetingkapDiterima` accepting n−2 with grace 1 → 1 red;
  `bakiMs` returning 0 on a window edge → 2 red; `kodJiran` ignoring n+1 → 2 red; `kiraKehadiran` counting an extra as present
  → 2 red; `formatKod` without leading zeros → 4 red.

# P9-12 — Hadir task 7 fix: P13 schema property test made sensitive (single mutation)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T19:14:46Z → 2026-11-18T19:25:32Z (rc 0, background run)
- **Kiro session:** `~/.kiro/sessions/cli/bd770f39-6908-4565-a9c3-30597befd485` (`scripts/kiro-sesi.sh "Task P9-12"` before `/usage`)
- **Credits:** **4.91** (`/usage` kiroween-26: 486.39 → 491.30 of 4000)
- **Kiro features used:** custom agent `rangka`; agent hook `postToolUse` on every write (vitest of the touched package); allow-listed
  shell (`pnpm -s vitest run …`, `pnpm -s typecheck`, `git diff --stat`). `cp` for a backup was refused by the non-interactive
  permission gate, so Kiro applied and reverted each sabotage with file edits.
- **Why this session:** the independent reviewer rejected P9-11: three sabotages of `binaSkemaTetapanHadir` (upper bound `maks + 1`,
  lower bound `- 1`, duplicate-role check removed) all stayed green 7/7, because the property drew every field independently (almost
  every candidate already invalid in several fields) and the "valid" property never drew edge values.
- **Prompt (summary; full text in the session transcript):** "Task P9-12": change only the test file; replace the agreement property by
  a single-mutation property (start from a valid candidate, change exactly one field to an edge or invalid value from a per-key list:
  lo − 1, lo, maks, maks + 1, lowest − 1, non-integer, unsafe integer, string, null; grace −1/0/1/2/"1"; empty/duplicate/blank-label/
  malformed jenis; empty/duplicate/unknown roles), count both verdicts and require each ≥ 20 %; add deterministic edge tests against the
  config bounds (no owner values hard-coded); fix the `kunciRalatTetapanHadir` comment (the `ralat.hadir.tetapan.*` keys reach the
  mesej files in task 13); prove each sabotage now fails.
- **Files written by Kiro:** `apps/hadir/src/tetapan/skema.property.test.ts` (rewritten: 500-run single-mutation property with verdict
  tally, 18 example edge tests, header comment; unused `arbAngka`/`arbCalon` removed), `apps/hadir/src/tetapan/skema.ts` (one comment
  line only).
- **Kiro's own report:** sabotage 1 fails 9 tests, sabotage 3 fails 2; runs at 1000 took ~4.3 s, so 500 runs.
- **Edited by Claude Code (orchestrator):** none in code of its own. A `git checkout` in the orchestrator's sabotage re-check reverted
  Kiro's comment line in `skema.ts`; the orchestrator re-applied that exact line (same text as Kiro's, shown in Kiro's `git diff`), and ran
  `biome check --write` on `apps/hadir/src/tetapan/` (one line-wrap change in the property chain, formatter only). Wrote the prompt, this log, the `kredit.tsv` line and the D43 note; ran the
  sabotage script below.

## Checks run by Claude Code (orchestrator), Node 22
Sabotage script `state/kiro/sabotaj-P13.sh` (applies each sabotage with `sed`, runs the test file, restores; git-ignored).
- **Before (HEAD `ac16b46`, control):** baseline 7/7; sabotage 1 7/7 passed; sabotage 2 7/7 passed; sabotage 3 7/7 passed — the test
  caught nothing.
- **After:** baseline 25/25; sabotage 1 → 9 failed | 16 passed; sabotage 2 → 9 failed | 16 passed; sabotage 3 → 2 failed | 23 passed;
  `skema.ts` restored clean each time.
- The single-mutation property ALONE (`-t "exactly one field"`) fails under sabotage 1 and 2 with a counterexample (and under 3, see above),
  so the property is not carried only by the example tests.
- Clean file three runs in a row: 25/25 each; whole Hadir project 4 files 78/78; `pnpm -s typecheck` rc 0; biome clean after
  `--write`; `pagar semak` LULUS; `legasi semak --lintas --kandidat` on both files LULUS.

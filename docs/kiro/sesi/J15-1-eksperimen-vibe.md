# J15-1 — Experiment, vibe arm: the Pinjam stock rule from one free prompt, no spec (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-02T00:15:37Z → 00:21:53Z (6.3 min), rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/6d313705-870f-4c12-a012-f7d726456d5d` (`scripts/kiro-sesi.sh "Task J15-1 — Pinjam stock rule, VIBE"`).
- **Credits:** **1.51** metered in the session file (4 entries). `/usage`: kiroween-26 1772.63 → **1774.13**/4000.
- **Branch:** `eksperimen/vibe` (throw-away, **not merged into main**): `c3244c3` Kiro's files exactly as written, `47b4f19`
  formatter, `acf0e5f` acceptance check.
- **Kiro features used:** custom agent `rangka` (steering, specs and `docs/REKA.md` as resources); `postToolUse` hook (vitest after
  each code write); allow-listed `vitest` and `typecheck` commands.
- **Why:** the rules ask "How did this compare to vibe coding?" and the judging asks whether there was experimentation. Until now
  the text said no controlled comparison was run. J15 builds one small task twice from the same `main` commit (`db2b466`): this
  arm with one free prompt and no spec, J15-2 through the spec workflow.
- **The task (word for word the same in both arms):** a pure stock rule for Pinjam in `apps/pinjam/src/domain/stok.ts`:
  `PinjamanStok`, `stokTersedia(kuantiti, pinjaman, sekarang)` (quantity minus the units of loans out at that instant, never below
  0, invalid quantity = 0; "back" = return instant ≤ now, the rule of `statusPinjaman`) and `bolehPinjam(…, bilangan, sekarang,
  had)`; the per-loan limit as owner setting `tetapan.pinjaman.unitMaks` (5) in `konfig.json`, exposed in `konfig.ts`; tests next
  to the code; finish with vitest and typecheck passing.
- **Arm instruction:** "just build it — read the code you need, write the code and the tests, run the tests. Do NOT write or change
  any file under `.kiro/specs/`." Full prompt: `state/kiro/J15-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `apps/pinjam/src/domain/stok.ts` (36 lines), `apps/pinjam/src/domain/stok.test.ts` (81 lines,
  7 tests of which 2 fast-check properties), `apps/pinjam/konfig.json` (+1 −1), `apps/pinjam/src/konfig.ts` (+2).
- **Kiro's report:** `pnpm -s vitest run apps/pinjam` 4 files, 39 tests passed; `pnpm -s typecheck` passed; nothing written under
  `.kiro/specs/`. Checked: true (32 Pinjam tests on `main`, 39 here).

## Hook output (KAIT_LOG)

```
2026-12-02T00:16:44.665Z selepas-tulis apps/pinjam/konfig.json [kait] no check applies
2026-12-02T00:17:07.067Z selepas-tulis apps/pinjam/src/domain/stok.ts [kait] vitest apps/pinjam: OK
2026-12-02T00:17:08.757Z selepas-tulis apps/pinjam/src/konfig.ts [kait] vitest apps/pinjam: OK
2026-12-02T00:17:09.174Z selepas-tulis apps/pinjam/src/domain/stok.test.ts [kait] vitest apps/pinjam: OK
2026-12-02T00:27:56.077Z tamat [kait] i18n: OK
```

The `tamat` (stop) line is stamped six minutes after the run ended; where it came from was not established.

## Review (orchestrator, the same steps for both arms)

1. **Hidden acceptance check** `apps/pinjam/src/domain/stok.terima.test.ts`: 14 tests (13 examples at the edges named in the task,
   one fast-check property 0 ≤ available ≤ quantity), written by Claude Code before either Kiro run and never shown to Kiro.
   First run on Kiro's files: **14 of 14 passed, 0 failed.**
2. `biome check apps/pinjam`: 2 format errors (`stok.ts`, `stok.test.ts`), no lint error. Fixed by `biome format --write`
   (formatter only, no logic): **+18 −10 lines** (`47b4f19`).
3. Typecheck of the whole workspace: rc 0.

No follow-up Kiro session was needed.

## Edited by Claude Code (orchestrator)

- The prompt, this log, the `kredit.tsv` row, the formatter run named above, and the acceptance check (committed on the branch as
  `acf0e5f`). Its sha256 after one formatter pass of its own (done before the J15-2 run) is `2a290daf…`, the same file on both
  branches.

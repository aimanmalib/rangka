# J17-3 — tempah tests: the clone property D2/D3 follows the J17-2 day-0 rule

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-03T04:51:28Z → 05:02:27Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/35f04844-13a8-45ed-99dd-e2b894c379b4` (`scripts/kiro-sesi.sh "Task J17-3 — tempah tests: the clone property"`).
- **Credits:** **4.28** metered in the session file (12 entries).
- **Kiro features used:** custom agent `rangka`; steering; `postToolUse` hook (5 runs) and `stop` hook.
- **Why:** after J17-2 a full Tempah run failed the property "D2 and D3: … the copy keeps count, order, durations, local clock time
  …" on one random seed: `expected '2030-03-11' to be '2030-03-08'`, fast-check seed 564862156, counterexample Friday 8 March 2030
  after the last slot. The expected shift came from the test helper `hariAnjakTempah`, which still used the rule before J17-2.
- **Prompt (summary):** make the helper use the same rule as `klon.ts` (`tarikhGridDibuka`), not a copy of the old rule; search
  for other tests with the old rule; reproduce with the pinned seed first, fix, remove the pin; run the suite three times. Tests
  and helpers only. Full prompt: `state/kiro/J17-3-prompt.txt` (git-ignored).
- **Files written by Kiro:** `apps/tempah/src/demo/ujian/ringkasan.ts` (`hariAnjakTempah` now takes the clone date from
  `tarikhGridDibuka` and applies the same shift step as `klon.ts`), `apps/tempah/src/demo/klon.property.test.ts` (seed pinned to
  reproduce, then removed again).
- **Kiro's report, checked:** reproduced before the fix with the pinned seed (same counterexample), passed after; `vitest run
  apps/tempah` three times with fresh seeds: 57 files, 548 tests each; typecheck passed. Checked by the orchestrator: the full
  Tempah suite again, 57 files, 548 tests passed; `npx biome check` on the changed files clean.

## Hook output (KAIT_LOG, first and last lines)

```
2026-12-03T04:54:18.764Z selepas-tulis apps/tempah/src/demo/klon.property.test.ts [kait] vitest apps/tempah: problems
2026-12-03T05:04:11.962Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

The first hook run reported problems on purpose: it ran the property with the pinned seed before the helper was fixed.

## Edited by Claude Code (orchestrator)

- The prompt, this log and the `kredit.tsv` row.

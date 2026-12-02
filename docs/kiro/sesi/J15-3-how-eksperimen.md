# J15-3 — HOW-WE-USED-KIRO: the vibe-against-spec experiment table (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka-dokumen --trust-workspace --trust-tools=fs_read,fs_write,glob,grep`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-02T00:41:49Z → 00:42:41Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/584fe7fa-0eab-4656-ae60-38ca63121e95` (`scripts/kiro-sesi.sh "Task J15-3 — HOW-WE-USED-KIRO: the vibe-against-spec"`).
- **Credits:** **0.98** metered in the session file (6 entries). `/usage`: kiroween-26 1779.35 → **1780.33**/4000.
- **Kiro features used:** custom agent `rangka-dokumen` (D116: may write only the public documents); `postToolUse` hook (two
  runs, `no check applies` for Markdown).
- **Why:** the J15 experiment (logs `J15-1-eksperimen-vibe.md`, `J15-2-eksperimen-spec.md`) needed its result in the document
  that answers "How did this compare to vibe coding?".
- **Prompt (summary):** read both J15 logs; add a section "Vibe prompt against spec: one small experiment" after the correctness
  properties section, with a 5-row table (credits, minutes, hidden acceptance failures, lines changed in review, lines Kiro wrote),
  every value copied from the logs; state the result as it is and its limits (one task, one run each); name the batch-written spec
  files and Kiro's false "folder already existed" claim; add J15-1 and J15-2 to the post-freeze sentence; change no table number.
  Full prompt: `state/kiro/J15-3-prompt.txt` (git-ignored).
- **Files written by Kiro:** `docs/HOW-WE-USED-KIRO.md` (+27 −1).
- **Kiro's report, checked:** it listed each number with its source line in the logs; all match the logs. It added three sums
  itself (spec lines 57 + 51 + 15 = 123, test lines 94 + 194 = 288, tests 16 + 10 = 26), all correct. It moved the small
  `konfig.json` / `konfig.ts` edits into a note so the "code" column counts `stok.ts` only. "About 3.5 times" is 5.21 / 1.51 = 3.45.
  Its closing `git diff --stat; wc -l` call was refused: the agent's shell allow-list does not take a compound command (known since
  J12). It guessed the file stays under the 250 lines asked for; checked: **257 lines** (231 before), 7 over the limit set in the
  prompt. No repo rule caps this file; left as written.

## Hook output (KAIT_LOG)

```
2026-12-02T00:42:17.168Z selepas-tulis docs/HOW-WE-USED-KIRO.md [kait] no check applies
2026-12-02T00:42:17.169Z selepas-tulis docs/HOW-WE-USED-KIRO.md [kait] no check applies
```

## Edited by Claude Code (orchestrator)

- The prompt, this log, the `kredit.tsv` row, D118 in `docs/02-DECISIONS.md`; regenerated output only (`node scripts/angka-laman.mjs`,
  `pnpm xray:jana`). `legasi semak --kandidat docs/HOW-WE-USED-KIRO.md`: LULUS.

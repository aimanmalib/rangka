# J18-1 — demo: the per-connection start limit goes from 10 to 60 an hour (config value only)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-03T04:13:27Z → 04:16:16Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/0523a2c0-41ad-4cd6-81bf-e6083767b025` (`scripts/kiro-sesi.sh "Task J18-1 — demo: raise the per-connection"`).
- **Credits:** **1.23** metered in the session file (4 entries); the `kredit.tsv` row uses the `/usage` difference, kiroween-26
  1785.16 → **1786.40**/4000 = 1.24.
- **Kiro features used:** custom agent `rangka`; steering; `postToolUse` hook (1 run).
- **Why:** the pre-submission judge (3 Dec, round 4, item J18) used 9 demo starts in 37 minutes from one address. A judging panel
  behind one office NAT, where each judge tries admin and teacher in both apps, needs 16 or more starts and would have seen
  "Too many starts from your connection". The cap on live demo copies (`bilTenanMaks`, 200) is unchanged and still guards the host.
- **Prompt (summary):** change `demo.had.permulaan` in `packages/aplikasi/demo.lalai.json` from 10 to 60 and nothing else; find any
  test, comment or script that states 10 as the shipped default; run the demo tests of both apps and the typecheck. Full prompt:
  `state/kiro/J18-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `packages/aplikasi/demo.lalai.json` (one value).
- **Kiro's report, checked:** `pnpm -s vitest run packages/aplikasi packages/teras apps/tempah/src/demo apps/hadir/src/demo` 99 files,
  1,034 tests passed; `pnpm -s typecheck` exit 0 in all 7 workspace members. It found no test or script that states 10 as the
  shipped default (`e2e/demo_tolak.py` reads N from the loaded settings) and named four documents that still say 10:
  `.kiro/specs/demo/design.md` line 29 (the only current statement; updated in the next demo spec session) and three historical
  records (`docs/02-DECISIONS.md` lines 1277 and 1393, `docs/QUALITY-SWEEP.md` line 16), which stay as written.

## Hook output (KAIT_LOG)

```
2026-12-03T04:15:57.810Z selepas-tulis packages/aplikasi/demo.lalai.json [kait] no check applies
```

## Checks run by Claude Code (orchestrator)

- `git diff`: one line, `"had": { "permulaan": 60, "tetingkapMinit": 60 }`.
- The value is inside the bounds the same file sets (`had.permulaan` 1 to 1000), and `packages/aplikasi/src/demo/tetapan.ts`
  validates it at load: an out-of-range value stops the app at start, so the deploy health check would fail on a bad value.

## Edited by Claude Code (orchestrator)

- The prompt, this log and the `kredit.tsv` row.

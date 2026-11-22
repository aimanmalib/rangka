# P13-5 — Focus the invalid field after the error is laid out (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T18:06:19Z → 18:18:57Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/a73b4fcc-b540-4744-bc27-45810f332abb` (`scripts/kiro-sesi.sh "Task P13-5"`).
- **Credits:** **2.15** (`/usage` kiroween-26: 1505.42 → 1507.57 of 4000).
- **Kiro features used:** custom agent `rangka`; `postToolUse` hook (vitest apps/tempah after each write); allow-listed shell
  `pnpm -s vitest run apps/tempah/src/komponen` (10 tests), `pnpm -s typecheck`, `pnpm -s lint`; `stop` hook.
- **Why:** after deploying `fdf8f89` the production sweep passed check (F) on iPhone 13 and 320 in both languages and on 1440 in EN, but failed
  on 1440 in BM: label top 40.8, control top 68.8, sticky bar bottom 56 — one label line (24 px) too high. The orchestrator traced it: the three
  number fields share a grid row with `align-items: end`; in BM the neighbour label wraps to two lines, so the first field starts 24 px below the
  row top until its error renders; `fokusTampak` ran in `requestAnimationFrame` before React committed the error list, so the scroll used the
  old layout and the field moved up 24 px afterwards.
- **Prompt (summary):** keep the pending field key in a ref and run `fokusTampak` in a `useLayoutEffect` that depends on the error map, in
  both `BorangPeraturan` and `BorangSumber`; keep `align-items: end` and the add-row focus. Full prompt: `state/kiro/P13-5-prompt.txt` (git-ignored).
- **Files written by Kiro:** `apps/tempah/src/komponen/BorangPeraturan.tsx`, `apps/tempah/src/komponen/BorangSumber.tsx` (each with a
  `biome-ignore` explaining that the error map is the effect's trigger on purpose).
- **Edited by Claude Code (orchestrator):** none. Check: `e2e/sapuan.py --app tempah --lang ms` on a dev server — (F) passes on iPhone 13
  (label 64.2), 320 (64.2) and 1440 (64.8); the red control is production `fdf8f89` 1440 BM (label 40.8).

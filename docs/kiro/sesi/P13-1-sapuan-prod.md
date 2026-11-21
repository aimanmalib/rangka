# P13-1 — Production quality sweep script e2e/sapuan.py (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T15:28:44Z → 15:34:55Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/92df5bb4-2494-4255-adc4-bd0e2ca41b56` (`scripts/kiro-sesi.sh "Task P13-1"`).
- **Credits:** **12.60** (`/usage` kiroween-26: 1481.07 → 1493.67 of 4000).
- **Kiro features used:** custom agent `rangka` (steering + specs as resources); `postToolUse` hook on every write ("no check applies" to
  Python); `stop` hook (i18n OK, typecheck OK); shell `python3 -m py_compile` on the two new files.
- **Why:** plan item P13 asks for a WebKit sweep of every screen on the three LIVE URLs (menu after scroll, invalid form, empty/error states,
  crash wait) and the jury 10-second path measured in production. One-off capture scripts were rejected by reviewers before (P7), so the sweep is
  a committed script that fails with measurements.
- **Prompt (summary):** write only `e2e/sapuan.py` (+ `e2e/sapuan_js.py`), reuse the helpers of the existing suites, sign in on production
  through the demo buttons only (each button at most once per run because of the 10-per-hour start limit; storage state reused for the other
  faces/languages), checks (J) jury path ≤ 10 s, (L) layout/overflow/fixed overlap/status, (M) menus after scroll, (F) invalid forms (field between
  the sticky bar and the bottom bar, nothing saved), (K) 404 screens, (C) crash wait on iPhone 13. Full prompt: `state/kiro/P13-1-prompt.txt`
  (git-ignored).
- **Files written by Kiro:** `e2e/sapuan.py` (414 lines), `e2e/sapuan_js.py` (94 lines). Kiro predicted in its report that the Tempah
  settings form would fail (F) because `BorangPeraturan` does not move focus after a server error — the sweep confirmed it.
- **Edited by Claude Code (orchestrator):** none. The orchestrator deployed the three apps at `cef5127` before the sweep and ran it on
  production (results in `docs/QUALITY-SWEEP.md`).

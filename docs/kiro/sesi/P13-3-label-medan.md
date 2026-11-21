# P13-3 — Keep the label in view with the focused field; stricter sweep check (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T16:52:18Z → 16:57:12Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/d2a8eb22-3f0f-4967-9355-89243efbc6af` (`scripts/kiro-sesi.sh "Task P13-3"`).
- **Credits:** **1.71** (`/usage` kiroween-26: 1501.85 → 1503.56 of 4000).
- **Kiro features used:** custom agent `rangka`; `postToolUse` hook (vitest apps/tempah OK after the component write); allow-listed shell
  `pnpm -s vitest run apps/tempah/src/komponen`, `pnpm -s typecheck`, `pnpm -s lint`.
- **Why:** after P13-2 the orchestrator re-ran the sweep on a dev server: the invalid input was focused and in view (top 64.2 px, sticky bar
  bottom 56 px) but its label was hidden under the bar, because Tempah's `MedanBorang` had no `data-medan` wrapper and `fokusTampak` scrolled
  only the control.
- **Prompt (summary):** put `data-medan=""` on the `MedanBorang` wrapper (label + control + hint + error); in check (F) also measure the label
  (`label[for]`, else legend of the closest field/fieldset) and the error text, require label top ≥ bar bottom and error bottom ≤ bottom edge
  when the field fits. Full prompt: `state/kiro/P13-3-prompt.txt` (git-ignored).
- **Files written by Kiro:** `apps/tempah/src/komponen/MedanBorang.tsx`, `e2e/sapuan.py`, `e2e/sapuan_js.py`.
- **Edited by Claude Code (orchestrator):** none.

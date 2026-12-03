# J24-2 — ui skeleton: the organisation name fits at 320 px too; the label check skips screen-reader text

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22; worktree branch `j24`; user systemd
  scope (4 CPUs, nice 15).
- **Run (UTC):** 2026-12-03T06:00:46Z → 06:04:25Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/a7b2e9b6-53d9-4ea5-a578-638b82d77c66` (`scripts/kiro-sesi.sh "Task J24-2 — ui skeleton: the organisation name fits"`).
- **Credits:** **2.50** metered in the session file (7 entries).
- **Kiro features used:** custom agent `rangka`; steering; `postToolUse` hook (5 runs) and `stop` hook.
- **Why:** the orchestrator's run of `e2e/label_penuh.py` after J24-1: at 320x640 "SK Taman Cempaka Biru" needed three lines (50 px of
  text in a 34 px box, 78 px wide), and the approvals item was measured on its hidden screen-reader text instead of its label.
- **Prompt (summary):** three lines for the organisation name at 360 px or less (50.4 px inside the 56 px bar); wider screens keep
  two; measure only visible labels, including the approvals item. Full prompt: `state/kiro/J24-2-prompt.txt` (git-ignored).
- **Files written by Kiro:** `packages/ui/src/kerangka/bar.module.css` (`@media (max-width: 360px)` three-line clamp),
  `e2e/label_penuh.py` (hidden text = `display: none`, `visibility: hidden`, a box of 1x1 px or less, or `clip-path: inset(50%)`;
  a new check that the number of measured labels equals the number of navigation links).
- **Kiro's report, checked:** `vitest run packages/ui packages/aplikasi` 66 files, 619 tests passed; typecheck passed; lint clean.

## Checks run by Claude Code (orchestrator)

- `e2e/label_penuh.py` again: the name now shows whole on three lines at 320 px (scrollHeight 50 = clientHeight 50), but the script
  still allowed two lines. Claude Code tied the allowed line count to the stylesheet's own line clamp (below); then Tempah and Hadir,
  BM and EN, iPhone 13 and 320x640: **68 of 68 LULUS** (rc 0).

## Edited by Claude Code (orchestrator)

- `e2e/label_penuh.py`: the line limit is read from the element's computed `-webkit-line-clamp` (2 when unset) instead of a fixed 2.
  The prompt, this log and the `kredit.tsv` row.

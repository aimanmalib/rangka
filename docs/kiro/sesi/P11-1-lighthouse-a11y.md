# P11-1 — one committed Lighthouse accessibility check for Hadir and Tempah (build phase P11)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-20T18:30:19Z → 18:31:50Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/c487e8c3-aea0-4f75-8382-b36e7b780e23` (`scripts/kiro-sesi.sh "Task P11-1"`)
- **Credits:** **2.26** (`/usage` kiroween-26: 1162.32 before → 1164.58 after, of 4000).
- **Kiro features used:** custom agent `rangka` with its steering, agent hooks `postToolUse` + `stop`. Kiro ran no shell command
  (the prompt asked it not to: approval is not supported in non-interactive mode); the orchestrator ran every check below.
- **Prompt (summary):** until now the P8 (Tempah, D35) and P11 (Hadir) accessibility scores came from throw-away scripts outside
  the repo, so a reviewer could not rerun them. Write ONE file `e2e/lighthouse_a11y.py`: `--app hadir|tempah`, sign in through the
  real form as the demo pentadbir and pengguna (accounts from `benih.json`, slug from config), pass the cookies to Lighthouse,
  audit every page of a page list kept as data at the top of the file in BM and EN plus the sign-in page; Hadir opens one `e2e-`
  sesi through the form so the sesi, projector and check-in pages are audited while it is OPEN, and deletes it with the existing
  `bersihkan` (before, at the end, on SIGTERM); one line per page (score, role, path, failed binary audits); exit 1 below `--min`
  (default 90, the P11 bar) or on a missing report; reports outside the repo. No product code.
- **Files written by Kiro:** `e2e/lighthouse_a11y.py` (new, 176 lines; reuses `log_masuk`/`Semakan`/`baca_json` of
  `hadir_layout.py`, `buka_sesi` of `hadir_asas.py`, `AWALAN`/`bersihkan` of `hadir_sesi.py`).
- **Edited by Claude Code (orchestrator):** the prompt, this log, `kredit.tsv`, D77. No product or test file edited by hand.

## Checks run by Claude Code (orchestrator)
Lighthouse 12 (`~/.cache/rangka-lh`, host tool), Chromium from the Playwright cache, mobile form factor, accessibility only;
dev servers Hadir :3102 and Tempah :3106 (`BETTER_AUTH_URL=http://localhost:3106` — without it the Tempah sign-in is refused
"Invalid origin" and the script stops with one GAGAL line, rc 1) on `state/p6-demo.db`.

- `python3 -m py_compile e2e/lighthouse_a11y.py`: ok.
- `--app hadir`: **24 pages, all 100**, rc 0 — sign-in ms/en; pentadbir sesi list, `sesi/baharu`, sesi page, projector of the open
  sesi, `saya`, `tetapan`, `laporan` (ms + en); pengguna sesi list, `saya`, check-in `hadir/<id>` of the open sesi, `tetapan`
  refusal panel (ms + en). The `e2e-lh-*` sesi was deleted at the end.
- `--app tempah`: **16 pages, all 100**, rc 0 — sign-in ms/en; pentadbir day grid, `saya`, `kelulusan`, `tetapan`, `laporan`;
  pengguna day grid, `saya` (ms + en). Same as D35 (100 after the contrast fix).
- Control (sabotage, file restored from a copy after): the check-in kod field rendered with an empty label
  (`label=""` in `BorangKod.tsx`), run with `--min 100`: rc 1, `pages 24 · below 100 2 · lowest 96` — the two check-in pages
  `hadir/<id>` (ms, en) scored 96 with `label×1`, the other 22 stayed 100. Note: Lighthouse weights one missing label at 4 points,
  so this single fault passes the default `--min 90`; the P11 bar is 90, the measured state is 100 everywhere, and `--min 100`
  is the stricter guard to use when checking for regressions.
- Tempah rerun alone (the first Tempah log was written by two overlapping runs): 16 pages, all 100, rc 0.
- `bash scripts/gerbang-ujian.sh`: rc 0 (lint + typecheck + vitest + BM/EN keys); `pagar semak`: LULUS.
- P10 verification on the same HEAD (`3573c8d`, before this task), WebKit iPhone 13 + 320 (+ 1440 where the suite has it), one
  suite at a time: `hadir_layout` 16/16, `hadir_saya` 39/39, `hadir_tetapan` 36/36, `hadir_susun` 85/85, `hadir_aliran` 30/30,
  `hadir_kehadiran` 39/39 — **245/245**, every suite rc 0.

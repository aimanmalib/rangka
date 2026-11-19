# P9-37 — Hadir task 24 e2e: tenancy check restated for R10, new "own" check (j)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`)
- **Start / end (UTC):** 2026-11-19T14:36:49Z → 14:38:44Z (rc 0)
- **Kiro session:** `~/.kiro/sessions/cli/041a281e-afd6-4a48-83cb-04bb0395c069` (`scripts/kiro-sesi.sh "Task P9-37"`)
- **Credits:** **2.89** (`/usage` kiroween-26: 858.52 → 861.41 of 4000)
- **Kiro features used:** custom agent `rangka` with steering; spec task 24 (R10) as the source of the checks.
- **Prompt (summary):** edit only `e2e/hadir_paparan.py`. (c): signed out 401; the other org's pengguna on this URL 403, and on its own
  org's URL with this sesi id 403 with a body byte-identical to its unknown-id request; the other org's STAF on its own URL with this id
  404 byte-identical to the unknown id; all `no-store`, no kod. New (j) per face: a second staf (`Staf Cempaka 2` from `benih.json`) gets
  the refusal panel on the first staf's projector page (no QR, no kod, no overflow), denyut 403 `no-store` without kod, and the list row
  has no `/paparan` link; a pengguna on `sesi/baharu` gets the refusal panel, no `input`, no overflow; screenshots of both panels.
- **Files written by Kiro:** `e2e/hadir_paparan.py`.
- **Edited by Claude Code (orchestrator):** two fixes in `e2e/hadir_paparan.py` found by running it: (1) `semak_milik` counted the list
  row after `ctx.close()` (`TargetClosedError` on every face) — the count is now taken before the context closes; (2) check (h) measured
  at an arbitrary instant and failed once per run on a random face because the board was showing "waiting for a new code" at a window
  edge (screenshot confirmed; that state hides the kod by design) — it now waits for `[data-kod]` (≤ 60 s) before measuring.
- **Result:** `hadir_paparan.py` 42/42 (3 faces × 14), rc 0. Screenshots of the refusal panels in the evidence folder
  (`hadir-paparan-*-tolak-paparan.png`, `*-tolak-baharu.png`).

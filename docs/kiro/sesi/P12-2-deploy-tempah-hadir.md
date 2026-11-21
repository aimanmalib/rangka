# P12-2 — Deploy plumbing for Tempah and Hadir, nightly demo reset, uptime check (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `auto`, no custom
  agent: the `rangka` agent may not write the root `Dockerfile` or `deploy/`, same as P3c-2), owner's Kiro account (`kiroween-26`).
- **Run (UTC):** 2026-11-21T07:52:45Z → 07:56:01Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/00f3b0ac-5f68-428f-857d-5ace5b9a2f55` (`scripts/kiro-sesi.sh "Task P12-2"`).
- **Credits:** **3.25** (`/usage` kiroween-26: 1381.93 → 1385.18 of 4000).
- **Kiro features used:** spec-driven tasks (Tempah task 13, Hadir task 22, both ticked by Kiro), steering, file tools.
- **Prompt (summary):** measured facts (one container + volume + traefik file per app, DNS already answers, migrations folders the
  reset needs, demo secret ≥ 32 chars, cron PATH `/usr/bin:/bin`); asked for the Dockerfile tool stage + migration folders,
  `deploy/apl.{tempah,hadir}.env` (`DEMO=1`), `deploy.sh` demo secret + reset after the health check (rollback on failure) +
  `--status` demo line, `deploy/demo-set-semula.sh` (nightly, alert per failing app), `deploy/uptime.sh` (alert on state change after
  2 failures, stops after 2027-01-29), offline test `deploy/uji-skrip.sh`, README. Full prompt: `state/kiro/P12-2-prompt.txt`.
- **Files written by Kiro:** `Dockerfile`, `deploy/apl.env` (`DEMO=0`), `deploy/apl.tempah.env`, `deploy/apl.hadir.env`,
  `deploy/deploy.sh`, `deploy/demo-set-semula.sh`, `deploy/uptime.sh`, `deploy/uji-skrip.sh`, `deploy/README.md`,
  `.kiro/specs/tempah/tasks.md`, `.kiro/specs/hadir/tasks.md`.
- **Edited by Claude Code (orchestrator):** `chmod +x` on the three new scripts (Kiro cannot set modes).
- **Checks run by the orchestrator:** `bash deploy/uji-skrip.sh` → `ok 12/12`; shellcheck: 4 × SC2319 in `uji-skrip.sh` → fixed by
  Kiro in P12-3, then clean. Deploy results: see P12-4 and the P12 record in `docs/02-DECISIONS.md` (D90).

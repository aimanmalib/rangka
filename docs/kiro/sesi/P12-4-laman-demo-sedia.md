# P12-4 — Landing page demo cards switched on after the public check (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T08:10:06Z → 08:10:48Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/22b61e86-47b5-4038-8667-b17e587c7174` (`scripts/kiro-sesi.sh "Task P12-4"`).
- **Credits:** **1.48** (`/usage` kiroween-26: 1385.97 → 1387.45 of 4000).
- **Kiro features used:** custom agent `rangka` with its steering; hooks `postToolUse`/`stop`.
- **Prompt (summary):** the measured public check of both apps (200 + noindex, GET demo route 405, WebKit demo press → fresh tenant in
  1.8–2.6 s, no overflow); set `sedia: true` on both demo cards in `apps/laman/konfig.json`; change a test only if it locks the real
  value. Full prompt: `state/kiro/P12-4-prompt.txt`.
- **Files written by Kiro:** `apps/laman/konfig.json` (two `sedia` values). Kiro found no test that locks the real value (the real-config
  test checks `typeof sedia === "boolean"` and the link shape).
- **Kiro's report (kept):** cards now link to `https://<app>-rangka.sasateguh.com/<ms|en>/masuk?demo=1` by page locale; the
  "being built" text no longer shows.
- **Edited by Claude Code (orchestrator):** none. **Checks:** vitest `apps/laman` 115/115; live check after the laman deploy in D90.

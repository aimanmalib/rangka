# J20-1 — documents: README and the Kiro write-up after jury round 4

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka-dokumen --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22; user systemd scope (4 CPUs, nice 15).
- **Run (UTC):** 2026-12-03T06:26:49Z → 06:29:09Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/e8c1fbbe-4610-45a5-a123-8b9283da71e6` (`scripts/kiro-sesi.sh "Task J20-1 — documents: README and the Kiro write-up"`).
- **Credits:** **3.85** from `/usage` (1917.20 → 1921.05; no other Kiro session ran); 3.86 metered in the session file (15 entries).
- **Kiro features used:** custom agent `rangka-dokumen` (writes only the public documents; read-only shell list); steering; hooks.
- **Why:** after J17 to J27 the README still showed three judges' steps, no haunted-house button and two counts typed by hand that the
  pre-submission judge found stale (31 e2e scripts for 37, 112 decisions for 121).
- **Prompt (summary):** the six judges' steps of the submission text; one or two sentences on the haunted-house button and its
  template setting (demo spec R12); the e2e and decision counts from `node scripts/angka.mjs --md`; keep the AI disclosure the
  organisers ask for, complete and short; a short paragraph in `docs/HOW-WE-USED-KIRO.md` on how round 4 ran; the Malay twin.
  Full prompt: `state/kiro/J20-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `README.md` (210 lines), `README.ms.md` (110 lines), `docs/HOW-WE-USED-KIRO.md`.
- **Kiro's report, checked:** it took only `ujian.e2e` (38) and `dokumen.keputusan` (123) from the script output and listed the
  other stale numbers (session logs, credit rows, message keys, test files, Tempah 56 %) for the freeze pass that follows (J25).
  It dropped two sentences from the AI disclosure: the video's recording commit and the forum-thread reference; all four tools stay
  named (Kiro CLI and Crew, Claude Code, the ElevenLabs voice clone).

## Edited by Claude Code (orchestrator)

- The prompt, this log and the `kredit.tsv` row. The numbers of the third freeze are filled in by Claude Code in the J25 commit.

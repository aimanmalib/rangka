# P11b-27 — Demo spec task 19: record the demo decisions with rollback notes (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T06:54:56Z → 06:56:49Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/9216e5fb-2eef-424c-a07e-31e0fa2fd2f5` (`scripts/kiro-sesi.sh "Task P11b-27"`).
- **Credits:** **5.12** (`/usage` kiroween-26: 1374.37 before → 1379.49 after, of 4000).
- **Kiro features used:** spec-driven task (task 19 of `.kiro/specs/demo/tasks.md`, ticked by Kiro), custom agent `rangka` with its
  steering, agent hooks `postToolUse` + `stop` (no code file written, so no test run was triggered). One shell call (`true`) was refused
  (non-interactive mode); every check below was run by the orchestrator.
- **Prompt (summary):** task 19 only, no product or test code; read D78–D88 (do not edit `02-DECISIONS.md`); in the design section
  "Decisions the owner should know" end each item with "Recorded / Built / Rollback", add "Public sign-up off" and "Clone design"
  (plus the database rate limit and the tenant-capped session if D78–D88 record them), find each fact in the code first, correct text
  that is no longer true, at most 7 items; report each correction with the file that proves it and any decision no D record covers.
- **Files written by Kiro:** `.kiro/specs/demo/design.md` (section "Decisions the owner should know": 5 → 7 items, each with
  Recorded/Built/Rollback), `.kiro/specs/demo/tasks.md` (task 19 ticked).
- **Kiro's corrections:** kill switch is `hidup` in the `demo` block of `packages/aplikasi/demo.lalai.json` (or an app's
  `tetapan.tetapanDemo`), not "`demo.hidup`" as a generic rollback item; trusted proxy list = `demo.proksiDipercayai`; laman link =
  `<urlAsas>/<lokal>/masuk?demo=1` (`urlDemoLaman`); route answers 405 / 403 before any read or write; route listed in
  `pengepala.tanpaSimpan` of both apps; demo user = first member by `ahli.dicipta_pada` (`pilihPenggunaDemo`).
- **Kiro's open notes:** the design "UI" section says the buttons go above the password form only for `?demo=1`, while D85 (and the
  code) also put them above for a `?demo=<error>` redirect — left as is (outside the scoped section), recorded in D89. The demo-user
  choice by creation order is covered by fixtures only, not by the real template (D80).
- **Edited by Claude Code (orchestrator):** none in the spec text. The prompt, this log, `kredit.tsv`, D89.
- **Checks run by the orchestrator:**
  - every path named on a "Built:" line exists (brace expansions expanded; 0 missing);
  - `proksiDipercayai` + `hidup` in `demo.lalai.json`, `urlDemoLaman` in `apps/laman/src/lib/konfigLaman.ts`, `pilihPenggunaDemo`
    ordered by `ahli.dicipta_pada` in `packages/teras/src/demo/mulaDb.ts`, `/api/demo/mula` in `tanpaSimpan` of both app `konfig.json`;
  - `bash scripts/gerbang-ujian.sh` (task 19's last step): run 1 2397/2398 (seed test timeout, fixed in P11b-28), run 2 rc 0, 2398/2398.

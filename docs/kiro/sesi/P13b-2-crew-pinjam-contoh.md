# P13b-2 — Kiro Crew Task Runner, second run: example tests for the loan-period module

- **Tool:** Kiro Crew `kirocrew 0.13.0` Task Runner, `kirocrew run state/kiro/crew/TASK-2.md --name p13b-2-pinjam-contoh --fresh
  --timeout 1400`, same configuration as the end of P13b-1 (workspace = this repo, write grants, Pinjam vitest as the test command),
  `kiro-cli acp` V3, model `auto`, owner's Kiro account (`kiroween-26`).
- **Task file:** `docs/kiro/crew/TASK-P13b-2-pinjam-contoh.md` (orchestrator). Transcript: `docs/kiro/crew/run-P13b-2.txt`.
- **Run (UTC):** 2026-11-21T19:47:43Z → 19:53:49Z (**5 min 46 s** on Crew's clock), rc 0, "7/7 tasks passed". Crew run id `TASK-2_1795290480`,
  branch `kirocrew/task/TASK-2_1795290480`.
- **Credits:** **10.34** (`/usage` kiroween-26: 1529.34 → 1539.68 of 4000).
- **Kiro features used:** Kiro Crew Task Runner (7 steps planned by Crew: read module, read style + config, then one step per function
  under test, then a test-and-fix step; per-step review; one commit per step).
- **Commits made by Crew:** `4b4f472` step 3 (`tarikhPulang` cases), `3771514` step 4 (`hariPinjamSah`), `c805a0a` step 5
  (`statusPinjaman`), `def7675` step 6 (`hariLewat`). Fast-forwarded unchanged.
- **Files written by Kiro (through Crew):** `apps/pinjam/src/domain/tempoh.test.ts` (23 example tests: Kuala Lumpur loan, period 1 and
  `hariMaks`, invalid periods and date, the New York spring change with due instants 23 h apart, status edges, days overdue). Crew also
  wrote a note `docs/kiro/sesi/2030-pinjam-tempoh-ujian-contoh.md` that the task did not ask for; its content is kept here and the
  orchestrator removed the file (`git rm`), because a file in this folder is read as a session log.
- **Result Kiro reported:** no change to `tempoh.ts` was needed.
- **Edited by Claude Code (orchestrator):** the task file; the `git rm` above; moved Crew's `runs.json` out of the repo.
- **Checks run by the orchestrator:** vitest `@rangka/pinjam` 3 files / 31 tests; `typecheck` rc 0; `biome check apps/pinjam` clean.
  Sabotage of `tempoh.ts` (restored after each): due = start of day D+N instead of D+N+1 → 5 red; `lewat` from `>` instead of `>=` → 2 red;
  dropping `Math.max(1, …)` in `hariLewat` → 0 red (an equivalent mutant: a late loan is read on day D+N+1 or later, so the count is
  already ≥ 1); returned `<` instead of `<=` → **0 red — a gap**, closed in P13b-3.

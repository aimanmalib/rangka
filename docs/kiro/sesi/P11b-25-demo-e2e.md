# P11b-25 — Demo spec task 17: WebKit e2e of the demo start in Tempah and Hadir (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T05:45:52Z → 05:49:25Z, rc 0 (background run).
- **Kiro session:** `~/.kiro/sessions/cli/30b64a6d-b5b7-4ad2-81f2-8e8b4f16c59c` (`scripts/kiro-sesi.sh "Task P11b-25"`).
- **Credits:** **6.26** (`/usage` kiroween-26: 1361.69 before → 1367.95 after, of 4000).
- **Kiro features used:** spec-driven tasks (task 17 of `.kiro/specs/demo/tasks.md`, properties D1 and D5), custom agent `rangka` with
  its steering, agent hooks `postToolUse` + `stop`. The agent's shell is refused in non-interactive mode (its `sed` to tick the task was
  refused; it ticked the task with its edit tool); the orchestrator ran every check below.
- **Prompt (summary; full text in the transcript):** task 17 only, no product code. A shared `e2e/demo_asas.py` (arguments, refusal
  when the database has no demo tables, settings and button texts read from `demo.lalai.json` and the teras message files, one random
  `x-forwarded-for` address from 198.51.100.0/24 per browser context so reruns never meet the per-address limit, `tekan_demo` = a real
  form POST, cleanup `pnpm demo:set-semula` at the end and on SIGTERM); `e2e/tempah_demo.py` (a)–(d); `e2e/hadir_demo.py` two faces.
- **Files written by Kiro:** `e2e/demo_asas.py` (new, 221 lines), `e2e/tempah_demo.py` (new, 174), `e2e/hadir_demo.py` (new, 83),
  `.kiro/specs/demo/tasks.md` (task 17 ticked). Helpers reused by import: `LIMPAH_JS` (hadir_aliran), `tunggu` (hadir_daftar),
  `buka_sesi`/`kod_db` (hadir_asas), `buka_grid` (tempah_staf), `sel_bebas`/`ketuk` (tempah-bar-geometri, loaded by path).
- **Edited by Claude Code (orchestrator):** none in the scripts or product code. The prompt, this log, `kredit.tsv`, D87.
- **Checks run by the orchestrator** (dev servers Tempah :3106 and Hadir :3102 on a throwaway copy of the demo DB after
  `pnpm demo:set-semula`, `RANGKA_DEMO_RAHSIA` = 48 random hex chars; copy and servers removed afterwards):
  - `python3 -m py_compile` on the three files: ok. pagar LULUS. `legasi semak --lintas` LULUS on `hadir_demo.py` and `demo_asas.py`.
  - `ujian-pelayar.sh python3 e2e/tempah_demo.py --db <copy>`: **6/6, rc 0, 69 s** — (a) iPhone 13 ms, teacher press → new tenant
    `demo-…` in 8.1 s, one `demo_organisasi` row, 390/390; (b) booked the first free cell on 2026-11-23 through the grid, row in A's
    organisation; (c) 320 en, admin press → a different tenant in 4.9 s, A's title not on B's grid (18 rows) and 0 rows of it in B (D1);
    (d) B presses teacher again → the SAME slug, 0 new tenant rows (D5). Cleanup: "tenan dipadam: 2".
  - `ujian-pelayar.sh python3 e2e/hadir_demo.py --db <copy>`: **10/10, rc 0, 59 s** — per face (iPhone 13 ms, 320 en): admin press →
    new tenant (11.4 s first compile, 2.5 s), no overflow (390/390, 320/320), sesi opened through the form, the projector shows a 6-digit
    kod equal to the stored kod of that sesi in the new tenant, no overflow on the projector. Cleanup: "tenan dipadam: 2".
  - **Sabotage (control):** step 4 of `pengendaliMula` (reuse of a live demo session) disabled in `packages/aplikasi/src/demo/mula.ts`
    → `tempah_demo.py` **rc 1, 1/6 red**: "(d) … slug demo-753c… vs slug_c demo-r6yu…, baris_baharu 1". File restored (`git diff` empty).
  - Screenshots (iPhone 13 and 320): `demo-tempah-{a-rumah,b-tempah,c-tenan-b,d-guna-semula}.png`,
    `demo-hadir-{iphone13-ms,320-en}-{a-rumah,d-projektor}.png` in the evidence folder.
- **Kiro's interpretations (kept):** `tenan_baharu` compares sets of organisation ids (not counts) so a tenant created by someone else
  during the run is not misread; Tempah books on the first date from tomorrow (within 8 days) that has a free cell.

# J27-2 — tempah: a third demo button, "Try the haunted house"

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22; git worktree branch `j27`; user
  systemd scope (4 CPUs, nice 15).
- **Runs (UTC), one Kiro session resumed twice with `--resume-id`:** 05:39:38Z → 05:46:53Z (killed by the scope's 6 GB memory cap:
  vitest started one worker per host CPU), 05:49:54Z → 05:55:57Z (killed again at 6 GB), 06:01:04Z → 06:11:31Z rc 0 (cap 12 GB,
  `VITEST_MAX_WORKERS=3`). Each resume told Kiro what had happened and to start from `git status`; no work on disk was lost.
- **Kiro session:** `~/.kiro/sessions/cli/cb50fcec-c283-4dd2-987d-6abd919c5518` (`scripts/kiro-sesi.sh "Task J27-2 — tempah: a third demo button"`).
- **Credits:** `/usage` 1862.46 → 1908.30 over the three runs (45.84) minus the metered sessions J24-1 (5.00) and J24-2 (2.50) that
  ran at the same time = **38.34**. The session file meters 10.25 for the last run only.
- **Kiro features used:** custom agent `rangka`; steering; specs (`.kiro/specs/demo`: J27-1 and J27-2 ticked); `postToolUse` hook
  (23 runs) and `stop` hook.
- **Why:** second half of the haunted-house button (J27-1 made the skeleton able to clone a template named by a button).
- **Prompt (summary):** Tempah owns a second demo template (`tempah-rumah-hantu` → `rumah-hantu-bukit-kabus`); a third button in
  Tempah's settings override; the label and an optional helper line in the message files; 6 to 8 more fictional bookings in the
  haunted-house seed; tests; e2e check (d) expects three Tempah buttons and a new check (g) presses the haunted button. The resumes
  also listed the exact shell command shapes the agent's allow-list accepts. Full prompts: `state/kiro/J27-2-prompt.txt`,
  `J27-2b-prompt.txt`, `J27-2c-prompt.txt` (git-ignored).
- **Files written by Kiro:** `apps/tempah/konfig.json` (`tetapan.tetapanDemo.butang`: the two buttons unchanged plus
  `{ kunci: "hantu", peranan: "pentadbir", label: "demo.cubaRumahHantu", templat: "tempah-rumah-hantu" }`),
  `apps/tempah/src/demo/index.ts` and `semai.ts` (second owned template, `templatRumahHantu()`), `scripts/demo-set-semula.ts`
  and its test (three template rows), `apps/tempah/benih-rumah-hantu.json` (9 bookings on relative days 0 to 4, 19:00 to 23:30),
  `packages/teras/mesej/en.json`, `ms.json` (`demo.cubaRumahHantu`, `demo.cubaRumahHantuBantuan`),
  `packages/aplikasi/src/masuk/ButangDemo.tsx`, its test and `demo.module.css` (a helper line under a button when a `<label>Bantuan`
  key exists, linked with `aria-describedby`), `packages/teras/src/demo/klon.test.ts` (the J27-1 expectation),
  `apps/tempah/src/domain/hariBuka.ts` (new `anjakanIkutHari`) and `apps/tempah/src/demo/klon.ts`, new
  `apps/tempah/src/demo/rumahHantu.test.ts`, `apps/tempah/src/demo/klon.property.test.ts`, `ujian/fixture.ts`, `benih.test.ts`,
  `semai.test.ts`, `e2e/laluan_juri.py` and `e2e/demo_asas.py`.
- **A change Kiro made beyond the prompt, kept after review:** a copy made on a weekday other than the template's could move a
  booking of an open day onto a closed day (the haunted house is open Thursday to Sunday only). `anjakanIkutHari` keeps the plain
  whole-day shift whenever it lands every open date on an open date; otherwise each open date keeps its place in the order of open
  days. Order is kept and two different dates never meet, so the overlap trigger still holds. Covered by `rumahHantu.test.ts`
  (every seed weekday × every copy weekday × two hours) and the clone property tests.
- **Kiro's report, checked:** `vitest run apps/tempah packages/aplikasi packages/teras` 141 files, 1,499 tests passed; `semak-i18n`
  0 problems; typecheck and lint clean. It could not run the e2e scripts (not on its allow-list).

## Checks run by Claude Code (orchestrator)

- `npx biome check` on the 17 changed files: clean. `py_compile` on the two e2e files: clean.
- The full gate on Depot CI and the e2e runs on the test clock are recorded in decision D123.

## Edited by Claude Code (orchestrator)

- The prompts, this log and the `kredit.tsv` row.

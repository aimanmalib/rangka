# How we used Kiro

Rangka was built for the Kiroween 2026 hackathon (Skeleton Crew). Kiro wrote the product code. This page lists each Kiro feature we
used, how we used it, what it cost and where the evidence is. Every number on this page comes from `node scripts/angka.mjs --md`
(counts from the repository files) or from the file named next to it. The session logs are the record of who wrote what; git shows one
account on every commit because the pipeline commits Kiro's work.

## The setup in one paragraph

Kiro CLI 2.37.0 runs headless on my server: `kiro-cli chat --no-interactive --agent rangka --trust-tools=<narrow list>`, one spec task
per run, on my own Kiro account. A second tool, Claude Code, wrote the task prompts and drafted the first spec (Kiro regenerated it on 1 Dec 2026), ran Kiro, reviewed the result,
ran the tests and deployed. My build gate refuses any change under `apps/`, `packages/`, `konsep/` or `powers/` that does not come with
a new session log in `docs/kiro/sesi/` and a new line in `docs/kiro/kredit.tsv`. There are **224 session logs**. Each one has the
prompt, the model, the start and end time, the credits, the files Kiro wrote, the hook output and anything Claude Code changed by hand.

Round 4 (3 Dec 2026, sessions `J17-1` to `J27-2`) ran as independent Kiro sessions in parallel git worktrees, merged by rebase. The
shared host has little memory: `J27-2` was killed twice by a 6 GB cap and resumed with `kiro-cli chat --resume-id`, and nothing on disk
was lost. The agent's shell allow-list refused compound commands (`J27-1` ran nothing and concluded the shell was off), so the prompts
now list the exact command shapes. In `J27-2` Kiro added `anjakanIkutHari` beyond its prompt: a demo copy made on another weekday
could move a booking of an open day onto a closed day. We kept it after review because order is preserved and tests cover it.

## The numbers

| What | Value | Source |
| --- | --- | --- |
| Kiro session logs | 224 | `docs/kiro/sesi/*.md` |
| Credits logged | 1,989.93 over 208 rows | `docs/kiro/kredit.tsv` |
| Specs | 5 (`rangka-teras`, `tempah`, `hadir`, `demo`, `pinjam`) | `.kiro/specs/` |
| Requirements | 10 + 14 + 14 + 12 + 4 | `## R<n>` headings in each `requirements.md` |
| Correctness properties | Tempah 16, Hadir 19, demo 10, skeleton 3 (48) | each `design.md` |
| Spec tasks | 22 + 26 + 36 + 36, all ticked except 6 of the 36 demo tasks (28 to 33, the J10 "join the scanned demo session" fix, built and tested in J10-1, boxes left unticked); Pinjam has requirements only | each `tasks.md` |
| Property test files (fast-check) | 45 | `*.property.test.ts` |
| Test files | 275 | `*.test.{ts,tsx,mjs}` under `apps/`, `packages/`, `scripts/` |
| Browser test scripts | 38 | `e2e/*.py` |
| Steering files | 4 | `.kiro/steering/` |
| MCP tools in our server | 4 | `packages/mcp-rangka/src/pelayan.ts` |
| Message keys, BM with an EN twin | 888 in 6 file pairs | `mesej/{ms,en}.json` |

Where the credits went, by slice (summed from `docs/kiro/kredit.tsv`):

| Slice | What Kiro built | Credits |
| --- | --- | --- |
| P1–P3c | steering, three concept sketches, monorepo, core database, auth, settings, seed, first live site | 52.00 |
| P4–P5b | custom agent and hooks, UI kit and app shell, generator, MCP server, power, Rangka site | 73.72 |
| P6–P8 | Tempah: spec, data, booking service, grid, approvals, settings, report, CSV, QR | 344.60 |
| P9–P11 | Hadir: spec, data, code service, check-in, projector, settings, report, CSV, accessibility | 743.44 |
| P11b | the 10-second demo: spec, tenant clone, closed sign-up, rate limit, buttons, e2e | 215.85 |
| P12–P12c | deploy, X-ray mode, third tenant, third app Pinjam | 100.64 |
| P13–P14 | live quality sweep and fixes, Kiro Crew, repo numbers script | 64.17 |
| P20 | link-preview metadata and the social card script | 11.56 |
| J1–J4 | jury round 2: judge path and demo buttons, judge page, skeleton spec regenerated, who-wrote-what script, Kiroween touches | 138.25 |
| J9a–J16 | jury round 3: seed password on the server, one Open Hadir session per demo copy, join the scanned demo copy, documents by the `rangka-dokumen` agent, judge page hero and Receipts, the vibe-against-spec experiment, README before the second freeze, two decimals for credits on the judges' page | 90.11 |
| J17–J27 | jury round 4: the grid and demo copies after a day's last slot, 60 demo starts an hour, judge page title, steps and FAQ, no cut-off labels on a phone, a demo button that names its template and the haunted-house button, README round 4 | 135.88 |
| J28 | jury round 5: step 4 names the demo's open Hadir session (Perhimpunan Mingguan) on the judges' page and in the README, six judge steps, spec counts from the script | 4.86 |
| J29–J33 | jury round 6: link-preview cards whose sentence fits, settings sentences a demo visitor can check, the video link on the judges' page, and the last documents session (video link, judges' steps, tests sentence) | 14.85 |

The sessions after the first freeze (J9a-1 to J11-2) are in these tables since the second freeze on 2 Dec 2026, and the round-4
sessions (J18-1 to J20-1) since the third freeze on 3 Dec 2026 (commit `c3c59cd`), and the round-5 sessions (J28-1, J28-2) since the
fourth freeze the same day (commit `e57fc3c`), and the round-6 sessions (J29-1, J29-2, J33-1) since the fifth and final freeze on
4 Dec 2026 (`docs/kiro/angka-beku.md`).

## CLI, Crew and IDE

**CLI.** Almost all work ran through Kiro CLI in headless mode. Large tasks used the `auto` model; small exact edits used
`claude-haiku-4.5`, which costs 0.4× (21 session logs name it). Long sessions ran in the background and were resumed with `--resume-id`
when a time limit cut them. The first slices ran on the free plan's 50 credits, before the Kiroween credits arrived (decision D4).

**Crew.** Kiro Crew's Task Runner built one module of the third app, Pinjam: the loan-period rules (spec requirement R4, a settings
block, `apps/pinjam/src/domain/tempoh.ts`, four property tests and 23 example tests). Two runs, 21.77 and 10.34 credits. Task Runner
split the task file into steps, ran each in a fresh session and committed each step; those commits are in the history as Crew made
them (`step 3: Create the test file…` to `step 6: Add hariLewat tests`). A sabotage check afterwards showed one boundary (a loan
returned at the exact due instant) was untested; a normal Kiro session added that test for 1.35 credits. The task files and run
transcripts are in `docs/kiro/crew/`; decision D94 records how the run was set up and what we skipped. The `/home/...` paths in the
task files and run transcripts there are paths on the build machine; the transcripts are kept as recorded and are not edited.

**IDE.** We did not build anything in the Kiro IDE, and we did not use Kiro on the web. `docs/kiro/IDE-SESSION-KIT.md` is a 90-minute plan for an IDE session; it is
optional and not part of the submission.

## Steering

Four files in `.kiro/steering/`, all `inclusion: always`: `product.md`, `tech.md`, `structure.md` and `bahasa.md`. The custom agent also
loads them as resources, so every session starts with them.

`bahasa.md` holds the four house rules: Malay and English from day one (no display text in code, every BM key has an EN twin),
product-grade UI tested on small screens, every value an office may change lives in settings or config, and small modules with
decisions written down. `tech.md` adds one hard rule: no `backdrop-filter` and no `filter: blur`, because they crash WebKit on iPhone.
The build gate also refuses that CSS in a diff.

The rule that paid off most is the message-file rule. Kiro never wrote Malay or English text into a component; it added keys to
`mesej/ms.json` and `mesej/en.json`, and the hook below checked them after each write. Today 888 keys have a twin and
`node scripts/semak-i18n.mjs` reports 0 problems.

## Specs

Five specs live in `.kiro/specs/`, all generated by Kiro. The skeleton spec, `rangka-teras`, was first drafted by Claude Code in Kiro's
format. Kiro regenerated it from the code on 1 Dec 2026, requirements first, then design, then tasks, and that session is logged like
the rest (`J3-1-spec-rangka-teras-semula.md`). Kiro generated the others itself from the start, phase by phase: requirements in EARS style first (`P6-1-spec-keperluan.md`, `P9-1-spec-keperluan.md`), then design
and tasks in a second session after reading the requirements back (`P6-2-spec-reka-tugas.md`, `P9-2-spec-reka-tugas.md`). The demo
spec was written whole (requirements, design, tasks) in one session and revised in a second (`P11b-1-spec-demo.md`). The Pinjam spec
has requirements only, generated with the app in `P12c-2-aplikasi-ketiga-pinjam.md`; its design and tasks were not written.

One spec task is one Kiro session and usually one commit. The Hadir spec has 36 tasks and took 51 sessions, because review findings
went back to Kiro as new sessions instead of being fixed by hand. Each design ends with a section "Decisions the owner should know",
and Kiro closed each app by auditing that list against the code (`P9-64-keputusan-hadir.md`, `P11b-27-demo-keputusan.md`).

## Correctness properties and property-based tests

Each app design has a **Correctness properties** section: Tempah P1–P16, Hadir P1–P19, demo D1–D10, skeleton X1–X3 (the X-ray counts). Kiro CLI does not
run the IDE's built-in property test runner, so we asked Kiro to turn every property into a fast-check test. There are 45 property test
files. Examples: "no two approved bookings of one resource overlap" (Tempah P10, two database connections racing), "an expired code is
never accepted" (Hadir P1/P2), "one person is never marked present twice, even with eight check-ins at once" (Hadir P7), "two demo
visitors never see each other's data" (demo D1).

They found real bugs:

- **Tempah P10** failed because the libsql driver kept a lock after `SQLITE_BUSY` and a busy timeout reached only one pooled
  connection. Kiro rebuilt the core connection around one write queue per database file (decision D18, `P6-7-benih-sifat.md`).
- **Tempah P1** (a reference model) failed on `seed: -374600417`: a booking from 01:30 to 03:00 in New York on 10 March 2030 was
  accepted, although those wall-clock slots do not exist on a daylight-saving day. The model was right and the service was wrong. The
  failure first showed up in a hook line during another session (`P7-14-semakan-kelulusan.md`); Kiro fixed the service in
  `P7-15` and added regression tests that fail without the fix (decision D27).
- **Tempah P6** generators widened ranges without checking for clock changes; a London date failed and the generator was fixed (D32).

For every fix the logs show a sabotage check: put the bug back and the property test turns red.

## Vibe prompt against spec: one small experiment

Session J15 built one small task twice from the same `main` commit (`db2b466`): the Pinjam stock rule, pure domain code in
`apps/pinjam/src/domain/stok.ts` with one owner setting, with the same task text in both runs. The vibe run used one free prompt and no
spec (`eksperimen/vibe`, log `J15-1-eksperimen-vibe.md`). The spec run used the spec workflow (`eksperimen/spec`, log
`J15-2-eksperimen-spec.md`). Both branches are throw-away and are not merged into main. Claude Code wrote a hidden acceptance check of
14 tests before both runs and never showed it to Kiro; after each run it ran that check, then `biome check` and typecheck.

| Measure | Vibe (J15-1) | Spec (J15-2) |
| --- | --- | --- |
| Credits metered | 1.51 | 5.21 |
| Minutes (wall clock) | 6.3 | 6.7 |
| Hidden acceptance tests failed on the first run | 0 of 14 | 0 of 14 |
| Lines changed in review (formatter only, no logic) | +18 −10 (2 files) | +21 −14 (1 file) |
| Lines Kiro wrote: spec / code / tests (number of tests) | 0 / 36 / 81 (7 tests, 2 of them properties) | 123 / 42 / 288 (26 tests, 10 of them properties) |

Both runs passed all 14 hidden checks on the first run, and both needed only a formatter pass. The spec run cost about 3.5 times the
credits for about the same minutes. It wrote a spec and far more tests, including property tests taken from the design (S1 to S7). This
is one task, run once per way, and the task was small and its prompt was already precise. It shows cost and test depth. It does not show
that one way gives fewer bugs. Each count of code lines is the new `stok.ts` only; both runs also changed `apps/pinjam/konfig.json` and
`apps/pinjam/src/konfig.ts` by a few lines, and the spec count is `requirements.md` 57, `design.md` 51 and `tasks.md` 15.

Two things the logs record: in the spec run the three spec files were written in one batch (all within 0.1 s), not as separate
phases with a review between them; and Kiro's report said the `pinjam-stok` spec folder already existed, which the git history shows is
false (no commit had touched it before the run).

## Hooks

Both custom agents (`.kiro/agents/rangka.json` and `rangka-dokumen.json`) run the same three hooks; all call one script, `scripts/kait/kait.mjs`, whose settings are in
`scripts/kait/konfig.json`.

- `postToolUse` (matcher `fs_write`): after each file Kiro writes, run only the check that matches the file: the BM/EN key check for
  message files, vitest for the package or app that changed.
- `stop`: the i18n check and the typecheck when the session ends.
- `agentSpawn`: the i18n check. It is configured but never fired in a headless V2 session (decision D12); it did run in the V3 session
  that used the power (D16).

Hooks print `[kait]` lines and never block a write. Counted by `scripts/bahagian-kiro.mjs` on 4 Dec 2026: 189 of the 224 session logs
name the `postToolUse` hook (or "agent hooks") or quote its `[kait]` lines, and in 56 of them the session log records that the hook
reported a failing or timed-out check, by the rule printed in the table two sections below (the list of those sessions is there too).
That is a floor, not a full count: the raw hook output (`KAIT_LOG`, not in the repository) shows failures in more sessions than the
logs record. Example from `P7-14`:

```
selepas-tulis apps/tempah/src/app/[locale]/o/[slug]/tindakan.ts [kait] vitest apps/tempah: problems
[kait]  FAIL  |@rangka/tempah| src/servis/tempahan.model.property.test.ts > P1 reference model > …
[kait] Error: Property failed after 14 tests
```

That line is how the daylight-saving bug above was found. A later example is J10: after Kiro wrote `BlokSertai.tsx`, the
`postToolUse` hook caught a real failing test, `xray/penanda.test.ts`, because the new block carried a marker that is not an X-ray
region. Session J10-2 fixed it (logs `J10-1-sertai-sesi-demo.md` and `J10-2-penanda-xray-sertai.md`). Two more hook files in `.kiro/hooks/` (`semak-i18n.json`,
`vitest-pakej.json`) are the IDE format of the same checks.

## Custom agents

There are two. Both keep the same hooks, load the steering files and the `rangka` MCP server, and have a command allow-list.

**`rangka` writes product code.** `.kiro/agents/rangka.json`: prompt in `.kiro/agents/prompts/rangka.md`; resources = the steering files, every spec and the design brief
`docs/REKA.md`; `fs_write` limited to `apps/`, `packages/`, `konsep/`, `powers/`, `.kiro/specs/`, `scripts/` and `e2e/`; shell limited
to an allow-list (vitest, typecheck, lint, the i18n check, `git status`/`git diff`, `pnpm install`, the generator, Drizzle migration
generation). When Kiro tried a command outside the list, the run refused it and Kiro said so in its report instead of working around
it (`P14-1-angka-repo.md` is a recent example). Every product session from P4 on uses `--agent rangka`.

**`rangka-dokumen` writes only documents** (decision D116). `.kiro/agents/rangka-dokumen.json` adds `docs/kiro/angka-beku.md` as a
resource. `fs_write` is limited to `README.md`, `README.ms.md`, `AI_USAGE.md`, `docs/HOW-WE-USED-KIRO.md`, `docs/hantar/blog-devto.md` and
`docs/kiro/WEB-SESSION-KIT.md`. Its shell allow-list is read-only: `node scripts/angka.mjs --md`, `node scripts/bahagian-kiro.mjs --md`
and `git status`, `git diff` and `git log`. It was added after the organisers answered on forum thread 45975 that documents should also be
written with Kiro. Session `J12-1` used it for the README sections, and this page is revised by the same agent.

## MCP

`packages/mcp-rangka` is our own MCP server, registered in `.kiro/settings/mcp.json` and pulled into the agent with `includeMcpJson`. It
has four tools: `senarai_modul` (list skeleton modules), `skema_tetapan` (settings schema), `keperluan_spec` (read a spec's
requirements) and `cipta_skrin` (scaffold a screen from a spec). Kiro called them while writing the Tempah and Hadir specs
(`P6-1`, `P9-1`), while building the grid (`P6-8`) and while generating Pinjam (`P12c-2`). It made spec work cheaper: Kiro asked for the
skeleton's settings schema and modules instead of reading every package.

## Powers

`powers/rangka` is a Kiro power: `plugin.json`, `mcp.json` pointing at our MCP server, and two skills, `new-app` and `screen-from-spec`.
It is installed with `kiro-cli powers install ./powers/rangka`. Only the V3 agent engine loads powers, so the session that used it ran
with `--agent-engine v3` and `kiro_powers` in the trusted tools. In `P5b-2-power-dipakai.md` Kiro activated the power, loaded both skills,
called three of its MCP tools and corrected the skills against the real generator template (decision D16). Ordinary sessions stay on V2.

## The generator and the third app

`pnpm rangka baharu <name>` creates a new app on the skeleton. Kiro used it to create Tempah and Hadir, and in `P12c-2` it generated the
third app, Pinjam, by itself in one recorded terminal session, then wrote its spec requirements and its first screen.

## X-ray: Kiro's work visible in the product

Press X in Tempah or Hadir. `scripts/asal-usul.mjs` reads the session logs and finds, for each skeleton region on the screen, the first
session that built it and its credits; `scripts/peratus-rangka.mjs` follows the imports of each app and counts how much of the code it
loads comes from `packages/`: Tempah 56 %, Hadir 48 %. Both scripts and the X-ray UI were written by Kiro (`P12b-*`, decision D91).

## Who wrote what, counted from the logs

The organisers asked (forum thread 45975, 30 Nov 2026) that work done with another AI coding tool be rebuilt by Kiro and disclosed.
This section is the disclosure in numbers. `node scripts/bahagian-kiro.mjs --md` (written by Kiro in `J3-2` to `J3-6`) reads every
session log and prints the table below (output of 4 Dec 2026, at the fifth and final freeze). It counts files and log sections, not lines: it cannot tell
which lines in a file each tool wrote, so it reports no line shares. Kiro's numbers in this repo (sessions, credits, files) do not
include Claude Code's work.

| Measure | Value | Rule |
|---|---|---|
| `sesi.log` | 224 | Files `*.md` directly in `docs/kiro/sesi/`. |
| `produk.failKini` | 939 | Files now under `apps/`, `packages/`, `powers/` and `.kiro/specs/` (not `node_modules`, `.next`, `dist`, `.turbo`). |
| `kiro.failDinamai` | 277 | Distinct file paths named in the Kiro sections of the logs; folders, globs and brace lists are not counted as files. |
| `kiro.failDinamaiMasihAda` | 261 | Of those, the files that exist in the working tree now. |
| `kiro.logBentukPendek` | 186 | Logs whose Kiro section has a code span that is not a file path (a short name or a folder); their files cannot be counted exactly from the text. |
| `claude.logBahagian` | 188 | Logs with an "Edited by Claude Code" section. |
| `claude.sebutan` | 66 | Product paths (file or short form) in those sections, once per log; listed below. |
| `claude.failBerbeza` | 35 | Distinct file paths among them. |
| `hook.logPostToolUse` | 189 | Logs that have a `## Hook…` heading section, or whose hook section (bullet, heading or inline `Hook log:` / `Hook output:` sentence) mentions `postToolUse`, `agent hooks` or `[kait]`. |
| `hook.logGagal` | 56 | Of those, logs whose hook section says problems, masalah, fail, red, timed out or timeout; a count of zero ("0 problems", "0 masalah", "0 failed", "0 timeouts") does not count (listed below). |

The full list of product paths Claude Code named in its "Edited by Claude Code" sections, one row per log with the quoted line, is
in [docs/kiro/bahagian-kiro.md](kiro/bahagian-kiro.md) (66 rows, 35 distinct file paths).

Sessions whose log records that the `postToolUse` hook reported a failing or timed-out check (a floor, see above): J1-1-cta-juri, J1-2-hari-penuh, J1-3-sauh-hari-sifar, J1-4-rumah-satu, J1-5-halaman-rumah, J1-6-url-masuk-demo, J10-1-sertai-sesi-demo, J10-2-penanda-xray-sertai, J11-2-kredit-dua-perpuluhan, J15-2-eksperimen-spec, J16-1-wira-xray-resit, J16-3-resit-telefon-kapsyen, J2-1-halaman-juri, J2-2-halaman-juri-baiki, J9a-1-kata-benih-pelayan, P11b-20-demo-butang, P12-1-alat-set-semula, P12b-3-ui-xray, P12c-2-aplikasi-ketiga-pinjam, P4-3-kerangka-papan, P4-4-baiki-semakan, P4b-1-kerangka-ui, P4b-10-jadual-telefon, P4b-2-komponen-pwa, P4b-3-baiki-jadual, P4b-4-ikon-svg, P4b-7-baiki-rupa, P5-1-penjana, P5-2-mcp-rangka, P5-4-gilap-laman, P6-6-servis-tempahan, P6-7-benih-sifat, P6-9-grid-semakan-reka, P7-13-kelulusan, P7-14-semakan-kelulusan, P7-16-tetapan-tempah, P7-18-navigasi-tempah, P7-2-masuk-tempah, P7-5-aliran-tempah, P7-7-bar-tempah-panel, P8-1-laporan-penggunaan, P8-6-eksport-csv, P8-8-qr-cetak-sumber, P8-9-kontras-dan-keadaan, P9-18-mesej-hadir, P9-35-pastikan-dibenarkan, P9-4-hadir-jana-kulit, P9-42-saya-semakan, P9-5-hasil-ke-teras, P9-50-zon-ke-teras, P9-7-panel-ke-ui, P9-9-layout-ke-aplikasi.

How to read the Claude Code list: each row quotes the log line that names the path. Most rows are deletions (Kiro cannot delete
files), formatter runs, dependencies added before a session, ticked task boxes, generated output, or files only read to check a
claim. A few are small hand edits (one CSS value in `P4-6`, one line in two spec designs in `P9-4` and `P9-10`, two package config
files in `P4b-1`). One more is not in the table: in `P4b-1` Claude Code also changed one comment in `BarRangka.tsx` (a
`biome-ignore` note); the log names it in its "After the session" line, which the script does not read.

## What Claude Code did

Claude Code (Anthropic) ran the pipeline. It wrote the task prompts, read each diff, ran the tests and deployed. It also drafted the
first spec, which Kiro regenerated on 1 Dec 2026 in session `J3-1`. The tests it ran are the unit, property and browser tests; it
diagnosed failures (the diagnosis goes into the next prompt or the log). Claude Code drafted the documents in `docs/` and the README
until 1 Dec 2026. From session `J12-1` on, Kiro writes them through the `rangka-dokumen` agent, and `AI_USAGE.md` lists who wrote each
document. Small edits Claude Code made itself (formatting, ticking a task box, a config value) are listed under
"Edited by Claude Code" in the log of that session. It did not write product code in place of Kiro; when Kiro could not run, the work
stopped.

## What we do not claim

- No property test here came from the IDE's PBT runner.
- A hook counts as used only when a session log quotes its output.
- The IDE was not used, and Kiro on the web was not used. No `IDE-*` or `WEB-*` session log exists.
- Git authorship is not evidence of who wrote a line; the session logs are.

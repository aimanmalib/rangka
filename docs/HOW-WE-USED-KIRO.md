# How we used Kiro

Rangka was built for the Kiroween 2026 hackathon (Skeleton Crew). Kiro wrote the product code. This page lists each Kiro feature we
used, how we used it, what it cost and where the evidence is. Every number on this page comes from `node scripts/angka.mjs --md`
(counts from the repository files) or from the file named next to it. The session logs are the record of who wrote what; git shows one
account on every commit because the pipeline commits Kiro's work.

## The setup in one paragraph

Kiro CLI 2.37.0 runs headless on my server: `kiro-cli chat --no-interactive --agent rangka --trust-tools=<narrow list>`, one spec task
per run, on my own Kiro account. A second agent, Claude Code, wrote the task prompts and the first spec, ran Kiro, reviewed the result,
ran the tests and deployed. My build gate refuses any change under `apps/`, `packages/`, `konsep/` or `powers/` that does not come with
a new session log in `docs/kiro/sesi/` and a new line in `docs/kiro/kredit.tsv`. There are **170 session logs**. Each one has the
prompt, the model, the start and end time, the credits, the files Kiro wrote, the hook output and anything Claude Code changed by hand.

## The numbers

| What | Value | Source |
| --- | --- | --- |
| Kiro session logs | 170 | `docs/kiro/sesi/*.md` |
| Credits logged | 1,594.42 over 154 rows | `docs/kiro/kredit.tsv` |
| Specs | 5 (`rangka-teras`, `tempah`, `hadir`, `demo`, `pinjam`) | `.kiro/specs/` |
| Requirements | 10 + 14 + 14 + 8 + 4 | `## R<n>` headings in each `requirements.md` |
| Correctness properties | Tempah 16, Hadir 19, demo 10, X-ray 3 | each `design.md` |
| Spec tasks | 14 + 24 + 36 + 19, all ticked | each `tasks.md` |
| Property test files (fast-check) | 45 | `*.property.test.ts` |
| Test files | 259 | `*.test.{ts,tsx,mjs}` under `apps/`, `packages/`, `scripts/` |
| Browser test scripts | 31 | `e2e/*.py` |
| Steering files | 4 | `.kiro/steering/` |
| MCP tools in our server | 4 | `packages/mcp-rangka/src/pelayan.ts` |
| Message keys, BM with an EN twin | 804 in 6 file pairs | `mesej/{ms,en}.json` |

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

## CLI, Crew and IDE

**CLI.** Almost all work ran through Kiro CLI in headless mode. Large tasks used the `auto` model; small exact edits used
`claude-haiku-4.5`, which costs 0.4× (20 session logs name it). Long sessions ran in the background and were resumed with `--resume-id`
when a time limit cut them. The first slices ran on the free plan's 50 credits, before the Kiroween credits arrived (decision D4).

**Crew.** Kiro Crew's Task Runner built one module of the third app, Pinjam: the loan-period rules (spec requirement R4, a settings
block, `apps/pinjam/src/domain/tempoh.ts`, four property tests and 23 example tests). Two runs, 21.77 and 10.34 credits. Task Runner
split the task file into steps, ran each in a fresh session and committed each step; those commits are in the history as Crew made
them (`step 3: Create the test file…` to `step 6: Add hariLewat tests`). A sabotage check afterwards showed one boundary (a loan
returned at the exact due instant) was untested; a normal Kiro session added that test for 1.35 credits. The task files and run
transcripts are in `docs/kiro/crew/`; decision D94 records how the run was set up and what we skipped.

**IDE.** We did not build anything in the Kiro IDE. `docs/kiro/IDE-SESSION-KIT.md` is a 90-minute plan for an IDE session; it is
optional and not part of the submission.

## Steering

Four files in `.kiro/steering/`, all `inclusion: always`: `product.md`, `tech.md`, `structure.md` and `bahasa.md`. The custom agent also
loads them as resources, so every session starts with them.

`bahasa.md` holds the four house rules: Malay and English from day one (no display text in code, every BM key has an EN twin),
product-grade UI tested on small screens, every value an office may change lives in settings or config, and small modules with
decisions written down. `tech.md` adds one hard rule: no `backdrop-filter` and no `filter: blur`, because they crash WebKit on iPhone.
The build gate also refuses that CSS in a diff.

The rule that paid off most is the message-file rule. Kiro never wrote Malay or English text into a component; it added keys to
`mesej/ms.json` and `mesej/en.json`, and the hook below checked them after each write. Today 804 keys have a twin and
`node scripts/semak-i18n.mjs` reports 0 problems.

## Specs

Five specs live in `.kiro/specs/`. Claude Code wrote the first one, `rangka-teras` (the skeleton), in the Kiro format. Kiro generated
the others itself, phase by phase: requirements in EARS style first (`P6-1-spec-keperluan.md`, `P9-1-spec-keperluan.md`), then design
and tasks in a second session after reading the requirements back (`P6-2-spec-reka-tugas.md`, `P9-2-spec-reka-tugas.md`). The demo
spec was written whole (requirements, design, tasks) in one session and revised in a second (`P11b-1-spec-demo.md`). The Pinjam spec
has requirements only, generated with the app in `P12c-2-aplikasi-ketiga-pinjam.md`; its design and tasks were not written.

One spec task is one Kiro session and usually one commit. The Hadir spec has 36 tasks and took 51 sessions, because review findings
went back to Kiro as new sessions instead of being fixed by hand. Each design ends with a section "Decisions the owner should know",
and Kiro closed each app by auditing that list against the code (`P9-64-keputusan-hadir.md`, `P11b-27-demo-keputusan.md`).

## Correctness properties and property-based tests

Each app design has a **Correctness properties** section: Tempah P1–P16, Hadir P1–P19, demo D1–D10, X-ray X1–X3. Kiro CLI does not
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

## Hooks

The custom agent runs three hooks (`.kiro/agents/rangka.json`); all call one script, `scripts/kait/kait.mjs`, whose settings are in
`scripts/kait/konfig.json`.

- `postToolUse` (matcher `fs_write`): after each file Kiro writes, run only the check that matches the file: the BM/EN key check for
  message files, vitest for the package or app that changed.
- `stop`: the i18n check and the typecheck when the session ends.
- `agentSpawn`: the i18n check. It is configured but never fired in a headless V2 session (decision D12); it did run in the V3 session
  that used the power (D16).

Hooks print `[kait]` lines and never block a write. Every session log since P4-3 quotes them. Example from `P7-14`:

```
selepas-tulis apps/tempah/src/app/[locale]/o/[slug]/tindakan.ts [kait] vitest apps/tempah: problems
[kait]  FAIL  |@rangka/tempah| src/servis/tempahan.model.property.test.ts > P1 reference model > …
[kait] Error: Property failed after 14 tests
```

That line is how the daylight-saving bug above was found. Two more hook files in `.kiro/hooks/` (`semak-i18n.json`,
`vitest-pakej.json`) are the IDE format of the same checks.

## Custom agent

`.kiro/agents/rangka.json`: prompt in `.kiro/agents/prompts/rangka.md`; resources = the steering files, every spec and the design brief
`docs/REKA.md`; `fs_write` limited to `apps/`, `packages/`, `konsep/`, `powers/`, `.kiro/specs/`, `scripts/` and `e2e/`; shell limited
to an allow-list (vitest, typecheck, lint, the i18n check, `git status`/`git diff`, `pnpm install`, the generator, Drizzle migration
generation). When Kiro tried a command outside the list, the run refused it and Kiro said so in its report instead of working around
it (`P14-1-angka-repo.md` is a recent example). Every session from P4 on uses `--agent rangka`.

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
loads comes from `packages/`: Tempah 57 %, Hadir 48 %. Both scripts and the X-ray UI were written by Kiro (`P12b-*`, decision D91).

## What Claude Code did

Claude Code (Anthropic) ran the pipeline. It wrote every task prompt and the `rangka-teras` spec, ran Kiro, read each diff, ran the
unit, property and browser tests, diagnosed failures (the diagnosis goes into the next prompt or the log), deployed, and wrote the
documents in `docs/` and the README. Small edits it made itself (formatting, ticking a task box, a config value) are listed under
"Edited by Claude Code" in the log of that session. It did not write product code in place of Kiro; when Kiro could not run, the work
stopped.

## What we do not claim

- No property test here came from the IDE's PBT runner.
- A hook counts as used only when a session log quotes its output.
- The IDE was not used.
- Git authorship is not evidence of who wrote a line; the session logs are.

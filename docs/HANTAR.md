# Submission text: Kiroween 2026 (Devpost)

> Draft for the owner (P14b). Paste field by field into the Devpost form at <https://kiroween.devpost.com/>. The owner presses
> Submit by hand. Who may write what: `docs/hantar/POLISI-AI.md`. Machine check: `python3 ~/hackathon/semak_hantar.py 2026-kiroween-2026`
> (limits in `~/hackathon/entri/2026-kiroween-2026/hantar.json`). Every number below has a source in this repository; the list is at
> the end of this file. Numbers that change while work goes on (logs, credits, tests) are refreshed from `node scripts/angka.mjs --md`
> and the latest gate run before Submit (P18).

## Checklist before Submit (a machine cannot check these)

- [ ] Rules re-read on the day of submitting (deadline, video limit, category text).
- [ ] YouTube video is **Public** and **"No, it's not made for kids"**; its link replaces the line under "Try it" (P16).
- [ ] Blog link added under "Try it" after the owner publishes it (P16).
- [ ] The live links open in a private window and on a phone; "Try as admin" works.
- [ ] Repository is public with the MIT licence shown in About (P17, P18).
- [ ] "Use of AI tools" gains the two owner lines only when they are true: "I read them and approved them" (after the owner reads
      this page) and the narration line (after the video with the cloned voice exists, P15/P15b).
- [ ] Gallery: the eight images in `docs/hantar/galeri/`, in order, captions from `docs/hantar/GALERI.md`.
- [ ] **The owner presses Submit by hand.** Afterwards: `python3 ~/hackathon/entri.py status 2026-kiroween-2026 dihantar --url-projek <url>`.

---

## Project name
Rangka

## Tagline
One bilingual skeleton for small Malaysian office systems, and two apps built on it: room booking and attendance. Press X on any screen to see which parts are skeleton.

## Track / category
Skeleton Crew. Bonus prizes: Best Startup Project, Blog Post, Social Blitz.

## Try it
- Live app: <https://rangka.sasateguh.com/en> (Tempah: <https://tempah-rangka.sasateguh.com/en>, Hadir: <https://hadir-rangka.sasateguh.com/en>)
- Video: the YouTube link is added here after the owner uploads the video (P16).
- Repository: <https://github.com/aimanmalib/rangka>

## About the project
<!-- huraian mula -->
## Inspiration

I'm Aiman. I run a small software studio in Malaysia, and a lot of what I build is small systems for schools and small offices.

They all start the same way. Sign-in. Roles. Malay and English. A settings screen, so the office can change the name, the colour and
the opening hours without calling me. An audit log, so there is a record of who changed what.

Malaysia has 10,238 government primary and secondary schools (data.gov.my, June 2025). Every one of them has rooms to share and
attendance to take. I did not want to write those five parts again for every system.

Skeleton Crew asks for exactly that shared base. So I started an empty repository on 1 November and built it once.

## What it does

Rangka means skeleton in Malay. It is one pnpm monorepo.

The skeleton is the `packages/` folder. `packages/teras` holds organisations, members and roles, settings stored per organisation
with defaults and limits, the audit log and the fictional seed data. `packages/aplikasi` holds sign-in, the organisation guard, the
"Try as" demo and X-ray mode. `packages/ui` holds the design tokens and the phone-first app shell. `packages/penjana` is the generator.

Two apps run on it, each in its own folder.

**Tempah** (booking), in `apps/tempah`. Pick a room and a time on your phone and book it with one button. If someone else took the
slot first, the cells turn red and say so; the service and a database trigger both refuse the overlap. An admin approves or refuses,
sees a usage report, downloads a CSV and prints a QR sign for each room.

**Hadir** (attendance), in `apps/hadir`. A code on the projector changes every 30 seconds by default. People type it on their phones
and the count on the projector updates by itself. A teacher can also mark people by hand, and the report exports to CSV.

Each app has its own settings screen built from the same skeleton pattern: hours, slot length, approvals and resource types in
Tempah, code length and timing in Hadir. The office changes them without touching code.

Press **X** on any screen. Yellow measuring lines mark what the skeleton provides, with the spec requirement and the Kiro session
that built each part. A script that follows each app's imports counts how much of the loaded code is skeleton: Tempah 57 %, Hadir 48 %.

A third app starts with one command, `pnpm rangka baharu <name>`. Kiro used it to make **Pinjam** (lending) in one recorded run:
8 minutes 6 seconds, 5.73 credits.

## How we built it

Kiro wrote the product code. I did not type it, and I want to be plain about how it was made.

I set up a pipeline on my server. It runs Kiro CLI headless, one spec task per run. A second agent, Claude Code, wrote the task
prompts and the first spec, reviewed each change and ran the tests. When Kiro got something wrong, the fix went back to Kiro as a
new prompt, or it is listed in that session's log.

My build gate rejects any change under `apps/` or `packages/` that has no new Kiro session log beside it. There are 170 logs in
`docs/kiro/sesi/`. Each one has the prompt, the model, the start and end time, the credits used, the files touched and the hook
output. `docs/kiro/kredit.tsv` adds up to 1,594.42 credits.

My part was the goal, the house rules, the budget and the yes or no on what goes public. The four rules in
`.kiro/steering/bahasa.md` are mine: Malay and English from day one, product-grade UI tested on an iPhone, every value an office may
change lives in settings, and small modules with the decisions written down.

Stack: Next.js App Router, TypeScript in strict mode, SQLite through Drizzle and libsql, better-auth, next-intl, fast-check, vitest,
and Playwright on WebKit with the iPhone 13 profile.

## Challenges we ran into

- **Two bookings at the same moment.** The property test for "no two approved bookings of one room overlap" raced two database
  connections and failed. The libsql driver kept a lock after a busy error. Kiro rebuilt the core connection around one write queue
  per database file.
- **Daylight saving.** A reference-model property test found that a booking from 01:30 to 03:00 in New York on 10 March 2030 was
  accepted, although those slots do not exist that day. The model was right and the service was wrong. The failure first showed up
  in a hook line during an unrelated session.
- **Safari on iPhone.** WebKit drew my time fields as `8:00:00 PG`, with seconds, on a Malay screen, and `step=60` did not change it.
  The fields became plain 24-hour text. A sticky booking bar also covered the cell you had just tapped after a clash; that took a
  committed geometry test on WebKit at 390 and 320 pixels before it stayed fixed.

## Accomplishments that we're proud of

- Two apps that do different jobs share 57 % and 48 % of their loaded code with the skeleton, and the product shows it with X-ray.
- A judge gets a private copy of a fictional school with one button and no password, so nobody's test spoils another's.
- 45 property test files, one or more per correctness property in the specs, and they caught real bugs.
- Lighthouse accessibility 100 on every Tempah and Hadir page checked.

## What we learned

One spec task per Kiro session is the right size. The schema task took 74 seconds and 1.43 credits. The settings task cost 8.12
credits and still needed a second session, because the first one wrote test fixtures without a user row and 26 tests failed on
foreign keys. Small tasks fail small.

Hooks are worth more than prompts. A hook that runs the right test after every file Kiro writes found the daylight-saving bug that
nobody was looking for.

## What's next

Pinjam, the lending app, is the next one on the skeleton. Its loan-period rules exist and are tested; its loan screens do not yet.
<!-- huraian akhir -->

## How Kiro was used

**CLI, Crew and IDE.** Almost everything ran through Kiro CLI, headless: `kiro-cli chat --no-interactive --agent rangka` with a
narrow `--trust-tools` list, one spec task per call. CLI fits a server pipeline: it runs without a screen, its output goes into the
session log, and long runs resume with `--resume-id`. The first slices ran on the free plan's 50 credits (49.71 used) before the
Kiroween credits arrived. I used `auto` for large tasks and `claude-haiku-4.5` for small exact edits. Kiro Crew's Task Runner built
one module of the third app, Pinjam's loan-period rules, in two runs (21.77 and 10.34 credits). The difference from CLI: Crew split
the task file into steps, ran each step in a fresh session and committed each one. A sabotage check afterwards showed one untested
boundary, a loan returned at the exact due instant, and a normal Kiro session added that test. I did not use the Kiro IDE.

**Steering.** Four files, always included: product, tech, structure and `bahasa` (language). The rule that paid off most is in
`bahasa.md`: no display text in code, and every Malay message key has an English twin. Kiro never wrote text into a component; it
added keys to the message files, and `node scripts/semak-i18n.mjs` reports 0 problems across 804 keys in 6 file pairs. The second
is a hard rule in `tech.md`: no `backdrop-filter` and no `filter: blur`. They have crashed WebKit on iPhone for me before.

**Specs.** Five specs. Claude Code wrote the first one, the skeleton, in Kiro's format. Kiro generated the Tempah and Hadir specs itself,
requirements first in EARS style, then design and tasks in a second session after reading the requirements back. Kiro also wrote
the demo spec (requirements, design and tasks in one session, then a revision) and the Pinjam requirements; Pinjam has no design or
tasks yet. Tempah has 14 requirements, 16 correctness properties and 24 tasks; Hadir has 14, 19 and 36. One task is one Kiro session and
usually one commit. Hadir's 36 tasks took 51 sessions, because review findings went back to Kiro as new sessions. Compared with vibe
coding: the three concept sketches at the start were vibe coded in three sessions for about 7.5 credits (15.5 with polish), and only one was used.

**Hooks.** The custom agent runs three hooks through one script, `scripts/kait/kait.mjs`. `postToolUse` fires after every file
Kiro writes and runs only the matching check: the language-key check for message files, vitest for the package or app that changed.
`stop` runs the language check and the typecheck. Every session log since P4 quotes the hook lines. The daylight-saving bug above
first appeared as `[kait] Error: Property failed after 14 tests` in one of them. `agentSpawn` never fired in a headless V2 session; I
say so in the repo.

**Custom agents.** One agent, `rangka`. Resources: the steering files, every spec and the design brief. File writes are limited to
`apps/`, `packages/`, `konsep/`, `powers/`, `.kiro/specs/`, `scripts/` and `e2e/`. Shell commands come from an allow-list: vitest,
typecheck, lint, the language check, `git status` and `git diff`, `pnpm install`, the generator and migration generation. When Kiro
tried something outside the list, the run refused it and Kiro said so in its report.

**MCP.** Our own server, `packages/mcp-rangka`, with four tools: list skeleton modules, read the settings schema, read a spec's
requirements, and scaffold a screen from a spec. Kiro called them while writing the Tempah and Hadir specs, while building the
booking grid and while generating Pinjam. Spec work got cheaper: Kiro asked for the schema instead of reading every package.

**Property-based testing.** Every correctness property became a fast-check test, 45 files in all, because Kiro CLI does not run the
IDE's property test runner. They found real bugs: the libsql lock after a busy error (two connections racing to book one room), the
daylight-saving booking in New York, and a test generator that ignored a London clock change. For each fix the log shows a sabotage
check: put the bug back and the property turns red.

**Powers.** `powers/rangka` packs our MCP server and two skills, `new-app` and `screen-from-spec`. It is installed with
`kiro-cli powers install ./powers/rangka`. Only the V3 agent engine loads powers, so one session ran on V3: Kiro activated the
power, loaded both skills, called three of its MCP tools and corrected the skills against the real generator template.

**Kiro inside the product.** X-ray mode reads Kiro's session logs. Each yellow label names the first session that built that part
of the skeleton and what it cost.

## Pre-existing code or work

None incorporated. The first commit is dated 1 November 2026. The repository uses open source libraries, among them Next.js,
next-intl, Drizzle ORM, libsql, better-auth, zod, fast-check, uqr, vitest, Playwright and Biome. I have built booking and school
systems before, in separate private codebases. No code, schema or assets from them are in this repository.

## Testing instructions (private field)

Open <https://rangka.sasateguh.com/en>. English is at the top right. Open Tempah or Hadir and click "Try as admin" or "Try as
teacher". No password is needed; you get your own private copy of a fictional school. The apps are at
<https://tempah-rangka.sasateguh.com/en> and <https://hadir-rangka.sasateguh.com/en>. Press X on any screen for X-ray mode. All
names and data are fictional and reset every night.

## Best Startup Project

Sasa Teguh is my studio in Malaysia (<https://sasateguh.com>). I build and run small systems for schools and small businesses.
Rangka is the base I will build the next ones on, and it is open source under MIT.

## Limitations

- The attendance code is a plain rotating code. Someone in the room can read it out to a friend outside. Hadir does not check
  location, device or network, on purpose.
- Pinjam is not deployed. It shows a third app made from the skeleton; it has one screen and one tested module.
- Lighthouse performance is not reported. It moved between 45 and 69 with the load on my shared server.
- No school uses Rangka today. The school in the demo is fictional.
- Git shows my account on every commit because the pipeline commits Kiro's work. Who wrote what is in the session logs.

## Use of AI tools

- **In the product:** none. Rangka does not call an AI model.
- **In development:** Kiro wrote the product code, through Kiro CLI with the `auto` and `claude-haiku-4.5` models and, for one
  module, Kiro Crew's Task Runner. Claude Code ran in an automated pipeline on my server. It wrote the task prompts and the first
  spec, reviewed each change, ran the tests and made the small fixes listed in the session logs.
- **In the video and this page:** Claude Code drafted this page, the README and the blog draft from the repository's logs and test
  results. All names and data in the demo are fictional.

## Built with
typescript · next.js · react · sqlite · libsql · drizzle-orm · better-auth · next-intl · zod · fast-check · vitest · playwright ·
biome · pnpm · kiro · kiro-cli · kiro-crew · model-context-protocol

## Sources for the numbers on this page

| Number | Source |
| --- | --- |
| 10,238 schools (7,778 primary + 2,460 secondary, 30 June 2025) | data.gov.my catalogue `schools_district`, rows "Malaysia / All Districts", read 21 Nov 2026 |
| 30-second code | `apps/hadir/konfig.json` → `saatPutaran` |
| 57 % and 48 % skeleton | `packages/aplikasi/src/xray/peratus.json` (`scripts/peratus-rangka.mjs`) |
| 8 min 6 s and 5.73 credits for Pinjam | `docs/kiro/sesi/P12c-2-aplikasi-ketiga-pinjam.md`, `docs/kiro/kredit.tsv` |
| 170 logs, 1,594.42 credits, 804 keys in 6 pairs, 45 property files, spec counts | `node scripts/angka.mjs --md` |
| 49.71 of 50 free credits | `docs/02-DECISIONS.md` (Kiroween credits entry, 16 Nov) |
| 74 s and 1.43 credits; 8.12 credits and 26 failing tests | `docs/kiro/sesi/P3-1-skema-db.md`, `docs/kiro/sesi/P3-2-tetapan-audit.md` |
| about 7.5 credits for three concept sketches (15.5 with polish) | `docs/kiro/kredit.tsv` row P1 (16.45 = steering 0.92 + sketch K1 ~2.5 + K2/K3 ~5 + polish ~8) |
| 21.77 and 10.34 credits for Crew | `docs/kiro/kredit.tsv`, decision D94 |
| 51 sessions for Hadir's 36 tasks | `docs/HOW-WE-USED-KIRO.md`, `docs/kiro/sesi/P9-*` |
| `8:00:00 PG` | decision D8 in `docs/02-DECISIONS.md` |
| Lighthouse accessibility 100; performance 45–69 | decision D77 (accessibility); `docs/QUALITY-SWEEP.md:85` (performance range) |

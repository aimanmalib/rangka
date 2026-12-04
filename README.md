<p align="center"><img src="docs/images/logo.svg" width="112" height="112" alt="Rangka logo"></p>

<h1 align="center">Rangka</h1>

<p align="center"><a href="https://github.com/aimanmalib/rangka/actions/workflows/ci.yml"><img src="https://github.com/aimanmalib/rangka/actions/workflows/ci.yml/badge.svg" alt="CI"></a> <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-2C5749" alt="Licence: MIT"></a> <img src="https://img.shields.io/badge/Kiroween%202026-Skeleton%20Crew-F2B705" alt="Kiroween 2026, Skeleton Crew"></p>

<p align="center"><b>One bilingual skeleton, two different apps a school office can run on a phone.</b> · <i>Satu rangka dwibahasa, dua aplikasi berbeza yang pejabat sekolah boleh guna dari telefon.</i><br>
<a href="https://youtu.be/EYYB7c-8pg4"><b>▶︎ demo video, 122 s</b></a> · <a href="https://rangka.sasateguh.com/en"><b>live site</b></a> · <a href="https://tempah-rangka.sasateguh.com/en/masuk?demo=1">Tempah demo</a> · <a href="https://hadir-rangka.sasateguh.com/en/masuk?demo=1">Hadir demo</a> · <a href="#six-steps-for-judges">six steps for judges</a> · <a href="docs/deck.pdf">deck (PDF)</a> · <a href="docs/HOW-WE-USED-KIRO.md">how we used Kiro</a> · <a href="docs/GLOSSARY.md">glossary</a> · <a href="README.ms.md">Bahasa Melayu</a> · Built in Malaysia by Aiman Malib · <a href="https://sasateguh.com">Sasa Teguh</a></p>

<p align="center">The video was rendered on 3 December 2026, at the third number freeze; its number card shows that day's counts, and the Kiro sessions after it are why the repository shows more.</p>

![Tempah, the booking app, on a 1440 px screen with X-ray mode on: yellow labels name the skeleton parts (top bar, language switch, account menu, table, navigation), the requirement and the Kiro session that built each one; the panel at the bottom left says 56 % of the code this app loads is skeleton](docs/images/tempah-xray-1440.png)

Small offices in Malaysia, such as a school office, a surau committee or a ten-person company, run on a few small systems: who
booked the hall, who came to the meeting. Each one is usually built from nothing, in one language, with the opening hours and the
room list written into the code. When the office changes a rule, someone has to change the program.

Rangka ("skeleton" in Malay) is the part those systems share, built once: organisations (tenants), sign-in, roles, settings with
defaults and limits, an audit log, Malay and English text, and a phone-first app shell. Two apps that do very different jobs sit on
top of it. **Tempah** books rooms and equipment on a day grid with approvals. **Hadir** takes attendance with a rotating code on a
projector and a check-in from each phone. A third app, **Pinjam**, was generated from the skeleton by Kiro in one recorded session.
Press **X** on any screen and the skeleton draws itself. Any visitor can also open a private copy of a haunted house, a third
organisation on the same Tempah, with one button; which template a button copies is a setting (demo spec R12).

This is my entry for the **Kiroween 2026** hackathon, category **Skeleton Crew**. Kiro wrote the product code; the
[AI disclosure](#ai-disclosure) says exactly who did what.

## Six steps for judges

No sign-up and no password. Each visitor gets a private copy of a fictional school. It is deleted after 24 hours. The language
switch is at the top right of every page. The same steps are in the submission text and on the judges' page of the Rangka site.

1. Open <https://tempah-rangka.sasateguh.com/en/masuk?demo=1> and press **Try as admin**. You get a day grid with five rooms and a projector set.
2. Tap a cell marked **Free** and press **Confirm booking**. Open **Approvals** and approve one of the waiting bookings. The page says "Booking approved."
3. Press **X**, or the X-ray button in the top bar. Yellow labels name each shared part, and a panel says 56 % of the code this app loads is skeleton.
4. Open <https://hadir-rangka.sasateguh.com/en/masuk?demo=1> and press **Try as admin**. In the list, tap **Perhimpunan Mingguan**
   (marked **Open**), then **Projector view**. The code changes every 30 seconds. The button **Open a session** above the list
   starts a new, empty session instead.
5. Scan the QR code with your phone and press **Join this session**. Type the code. The count on the projector goes from 4/9 to 5/9.
6. Back on Tempah's sign-in page, press **Try the haunted house**. The top bar turns purple and the rooms are the Hall of Mirrors, the Coffin Room and the Bone Corridor. Same skeleton, same app, another tenant.

The demo school keeps Malaysian school hours (UTC+8), so earlier slots today read Not bookable. If all of today's slots have passed, the grid opens on the next open day and says so.

| App | Live URL | What to try |
| --- | --- | --- |
| Rangka site | <https://rangka.sasateguh.com/en> | the skeleton, the two apps, the demo cards |
| Tempah (booking) | <https://tempah-rangka.sasateguh.com/en> | pick free slots on a weekday and book them; approve or refuse waiting bookings under Approvals; open Report and download the CSV; on the sign-in page, press Try the haunted house for a private copy of Rumah Hantu Bukit Kabus (Misty Hill Haunted House) |
| Hadir (attendance) | <https://hadir-rangka.sasateguh.com/en> | open the session Perhimpunan Mingguan (marked Open) and its projector screen: the code changes on a timer and the count updates by itself |

All names and data in the demo are fictional. Public sign-up is closed.

| Hadir projector screen | Tempah and Hadir on an iPhone 13 |
| --- | --- |
| ![Hadir projector page: a six-digit code in large type, a progress bar with "Code changes in 22 seconds", the count "4/9 present" and a QR code with the check-in address](docs/images/hadir-projektor-1440.png) | <img src="docs/images/tempah-iphone13.png" width="200" alt="Tempah day view on an iPhone 13: date strip, resource type filter, time slot table and the bottom navigation with a badge of 4 approvals waiting"> <img src="docs/images/hadir-iphone13.png" width="200" alt="Hadir session list on an iPhone 13 with the bottom navigation"> |

## What is in the box

| Part | Folder | What it does |
| --- | --- | --- |
| Core | `packages/teras` | SQLite through Drizzle and libsql; organisations, members and roles; settings stored per organisation with defaults and bounds; audit log; fictional seed data; demo tenant clone and reset |
| App glue | `packages/aplikasi` | sign-in (better-auth), organisation layout and guard, the "Try as" demo route, X-ray mode |
| UI | `packages/ui` | design tokens, form, table, empty and error states, the app shell with a bottom bar on phones and a rail on desktops |
| Generator | `packages/penjana` | `pnpm rangka baharu <name>` creates a new app on the skeleton |
| MCP server | `packages/mcp-rangka` | four tools Kiro can call: list modules, settings schema, spec requirements, scaffold a screen from a spec |
| Kiro power | `powers/rangka` | `plugin.json`, skills and `mcp.json` that wire the MCP server into Kiro |
| Tempah | `apps/tempah` | resources, day grid, booking with overlap refused (service and database trigger), approvals, my bookings, settings, utilisation report, CSV, printable QR signs |
| Hadir | `apps/hadir` | sessions, rotating code on a projector, phone check-in, manual marking, my attendance, settings, report, CSV |
| Pinjam | `apps/pinjam` | the third app: generated by Kiro, a catalogue screen and a loan-period module built by Kiro Crew's Task Runner (not deployed) |

The same skeleton gives both apps their sign-in, roles, settings screen pattern, navigation, language switch, 404 pages and demo. The
X-ray script counts the code each app actually loads: **Tempah is 56 % skeleton, Hadir 48 %**
(`packages/aplikasi/src/xray/peratus.json`, generated by `scripts/peratus-rangka.mjs`).

## Run it yourself

Node 22 and pnpm 12.9.1. These commands were run from a clean `git archive` of this repository.

```bash
pnpm install
pnpm seed                         # state/rangka.db with a fictional school
export RANGKA_DEMO_RAHSIA=$(node -e "console.log(require('crypto').randomBytes(24).toString('hex'))")
pnpm demo:set-semula              # the templates the "Try as" buttons copy
BETTER_AUTH_URL=http://localhost:3101 pnpm --filter @rangka/tempah dev
```

Then open <http://localhost:3101/en/masuk> and press "Try as admin". Hadir runs the same way on port 3102
(`pnpm --filter @rangka/hadir dev`). Make a new app with `pnpm rangka baharu <name>`. More in [CONTRIBUTING.md](CONTRIBUTING.md).

## Use it for your own office

There is no command yet that creates an organisation. An office starts from the seed files, the way the demo school does:

1. `packages/teras/benih.json`: put your office's name and titles in the first organisation, your staff (name, e-mail, role
   `pentadbir`, `staf` or `pengguna`) in `ahli`, and the password they all sign in with in `kataLaluanDemo`. Keep its `slug`, because Hadir
   and the demo reset look the organisation up by it.
2. `apps/tempah/benih.json`: your rooms in `sumber`, `tempahan` empty. Every e-mail in this file and in `apps/hadir/benih.json`
   must be one of your staff, and Hadir needs at least one sample session.
3. `pnpm seed`, start Tempah as above (no demo secret needed), sign in at `/en/masuk` and open `/en/o/<slug>`.

Checked from a clean `git archive` on 1 December 2026: a fictional office with one room seeded with exit code 0 and its admin saw that
room in Tempah. The workshop and haunted-house demo organisations are still seeded next to yours. Any visitor can open a private copy of the
haunted house with one button on Tempah's sign-in page, and the button's template comes from settings (demo spec R12).

## Where each judging criterion is answered

The five criteria in the official rules, in their wording.

| Criterion (official wording) | Where to look |
| --- | --- |
| Potential Impact | two office jobs on one base, in Malay and English; to see a rule change without code, open Settings in the Tempah demo, set Slot length to 60 and press Save; [Use it for your own office](#use-it-for-your-own-office) shows how an office starts; "Limits and honest notes" says plainly that no school uses it yet |
| Technological Implementation | [docs/HOW-WE-USED-KIRO.md](docs/HOW-WE-USED-KIRO.md): CLI and Crew, custom agent, hooks, specs, steering, MCP, property tests and powers, each with its evidence file, and what was not used |
| Design | the live apps on a phone; [docs/QUALITY-SWEEP.md](docs/QUALITY-SWEEP.md) |
| Innovation/Idea | X-ray mode: press X on any screen |
| Presentation | the video (122 s), the eight gallery images and the six judge steps above |

## How Kiro was used

The short version. The long one, with numbers and files, is [docs/HOW-WE-USED-KIRO.md](docs/HOW-WE-USED-KIRO.md).
The Kiro IDE and Kiro on the web were not used: no `IDE-*` or `WEB-*` session log exists.

| Kiro feature | How it was used here | Evidence |
| --- | --- | --- |
| Specs | Five specs, each written requirements then design then tasks by Kiro, and `rangka-teras`, first drafted by Claude Code, was regenerated from the code in session `J3-1`. | `.kiro/specs/*/`, `docs/kiro/sesi/J3-1-spec-rangka-teras-semula.md` |
| Correctness properties | Each design lists its properties (Tempah P1 to P16, Hadir P1 to P19, demo D1 to D10) and Kiro wrote them as fast-check tests, not through the IDE's runner. | `design.md` in each spec, `apps/*/src/**/*.property.test.ts` |
| Steering | Four files with `inclusion: always` load into every session, and `bahasa.md` holds the house rules. | `.kiro/steering/` |
| Custom agents | Two: `rangka` writes product code under narrow write paths and a command allow-list, and `rangka-dokumen`, added for session `J12-1`, may write only document files. | `.kiro/agents/rangka.json`, `.kiro/agents/rangka-dokumen.json`, the `J12-1` log |
| Hooks | The `postToolUse` hook runs the matching check after each write and in J10-1 caught a real failing test, `xray/penanda.test.ts`, that J10-2 fixed, while its other failure lines that session were timeouts on a loaded host. | `.kiro/agents/rangka.json`, `scripts/kait/`, `docs/kiro/sesi/J10-1-sertai-sesi-demo.md`, `docs/kiro/sesi/J10-2-penanda-xray-sertai.md` |
| MCP | Our own server `rangka` has four tools and both agents load it through `includeMcpJson`, and in session `P5b-2` Kiro called three of them. | `.kiro/settings/mcp.json`, `packages/mcp-rangka`, `docs/kiro/sesi/P5b-2-power-dipakai.md` |
| Powers | Kiro activated the installed power `rangka` (skills `new-app` and `screen-from-spec`) on the V3 engine in session `P5b-2` and corrected both skills. | `powers/rangka/`, `docs/kiro/sesi/P5b-2-power-dipakai.md`, decision D16 |
| Kiro Crew | Crew's Task Runner built Pinjam's loan-period module in two runs from task files that Claude Code wrote, and made the commits itself. | `docs/kiro/crew/`, logs `P13b-1` and `P13b-2`, decision D94 |
| Headless CLI | Product sessions ran as `kiro-cli chat --no-interactive --agent rangka` with a narrow `--trust-tools` list and never `--trust-all-tools`. | the "Tool" line of each log in `docs/kiro/sesi/`, `docs/kiro/KIRO-FEATURES.md` |

## Tests

Measured on 4 December 2026 on commit `b9ac1a1` (the gate run on Depot CI, `bash scripts/gerbang-ujian.sh`): lint, typecheck and
**2,999 vitest tests in 275 files passed**, BM/EN message check 0 problems.

- **Property-based tests:** 45 `*.property.test.ts` files with fast-check, one or more per correctness property in the specs. They
  found real bugs. Tempah P10 (two bookings at once on two connections) showed that the libsql driver kept a lock after `SQLITE_BUSY`,
  and the core database connection was rebuilt around one write queue per file (decision D18). Tempah P1 found that a booking across a
  daylight-saving change in New York was accepted even though its slots do not exist; the service now refuses it (D27).
- **Browser tests:** 38 Python Playwright scripts in `e2e/` on WebKit with the iPhone 13 profile, 320 px and 1440 px, in BM and EN. One
  example: `e2e/hadir_aliran.py` reads the code from the projector screen like a person would, types it on a phone and watches the
  count go from 0 to 1.
- **Accessibility:** Lighthouse accessibility 100 on every Tempah and Hadir page checked (`e2e/lighthouse_a11y.py`, decision D77).
- **Live sweep:** `e2e/sapuan.py` checks every screen of the three live URLs for overflow, menus after scrolling, invalid forms and
  404 pages ([docs/QUALITY-SWEEP.md](docs/QUALITY-SWEEP.md)).

Every number in this README comes from `node scripts/angka.mjs --md` (counts from the repo files) or from the test run named above.

## Limits and honest notes

- **The attendance code is a plain rotating code.** Someone in the room can read it out to a friend outside. Hadir does not check
  location, device or network, on purpose.
- **Pinjam is not deployed.** It exists to show a third app generated from the skeleton; it has one screen and one tested module.
- **The live apps run an earlier build** than the latest commit for documents and tests; the deployed commits are listed by
  `deploy/deploy.sh --status` and in [docs/QUALITY-SWEEP.md](docs/QUALITY-SWEEP.md).
- **Lighthouse performance is not reported.** It moved between 45 and 69 with the load on my shared server, so the number says nothing.
- **Kiro features we did not use:** the IDE's built-in property test runner (our property tests were written by Kiro CLI from the
  `design.md` properties). The `agentSpawn` hook never fired in a headless V2 session (decision D12); it did run in the one V3
  session that loaded the power (D16).
- **Not a product with customers.** No school uses Rangka today. The school in the demo is fictional.
- **Commit authorship.** Git shows my account on every commit because the pipeline commits Kiro's work. Who wrote what is in the
  session logs, not in `git blame`.

## How AI was used

Two AI tools worked on this repository in different roles, and a third made the video narration voice.

- **Kiro wrote the product code.** The build pipeline refuses any change under `apps/` or `packages/` that comes without a new Kiro
  session log in `docs/kiro/sesi/` (224 logs) with the prompt, model, start and end time, credits and files touched.
  `docs/kiro/kredit.tsv` adds up to 1,989.93 credits.
- **Claude Code orchestrated.** It ran in an automated pipeline on my server: it wrote the task prompts, ran Kiro, reviewed each
  change, ran the tests and deployed. Small fixes it made itself are listed under "Edited by Claude Code" in the session log of that change.

### AI disclosure

Kiro wrote the product code, through Kiro CLI with the `auto` and `claude-haiku-4.5` models and, for one module, Kiro Crew's Task
Runner. Claude Code ran in an automated pipeline on my server. It wrote the task prompts, reviewed each change, ran the tests and
made the small fixes listed in the session logs. It also drafted the first skeleton spec, which Kiro regenerated on 1 Dec 2026 in
session `J3-1`. The narration of the demo video is an AI clone of my own voice made with ElevenLabs, declared on the video's end card.

Kiro wrote the two README sections "How Kiro was used" and "How AI was used" in session `J12-1`, with the `rangka-dokumen` agent.
Claude Code drafted the rest of this README and the other documents, unless [AI_USAGE.md](AI_USAGE.md) names a Kiro session for a
document; that file lists each document. The Kiro / Claude Code split is counted in
[docs/kiro/bahagian-kiro.md](docs/kiro/bahagian-kiro.md). All names and data in the demo are fictional.

## Pre-existing work

None incorporated. The first commit is dated 1 November 2026. The repository uses open source libraries, among them Next.js,
next-intl, Drizzle ORM, libsql, better-auth, zod, fast-check, uqr, vitest, Playwright and Biome. I have built booking and school
systems before, in separate private codebases; no code, schema or assets from them are in this repository.

## Documentation

| File | What it holds |
| --- | --- |
| [docs/HOW-WE-USED-KIRO.md](docs/HOW-WE-USED-KIRO.md) | every Kiro feature, how it was used, the numbers and the evidence |
| [AI_USAGE.md](AI_USAGE.md) | every AI tool used to make Rangka, what each one made, and the file that proves it |
| [Glossary](docs/GLOSSARY.md) | the Malay words in code, folders and screens |
| [docs/02-DECISIONS.md](docs/02-DECISIONS.md) | 125 decisions, each with why, what was measured and how to roll it back |
| [docs/QUALITY-SWEEP.md](docs/QUALITY-SWEEP.md) | the WebKit sweep of the live URLs and what it fixed |
| [docs/kiro/KIRO-FEATURES.md](docs/kiro/KIRO-FEATURES.md) | what the Kiro docs say, what CLI 2.37.0 supports, where Rangka uses it |
| [docs/REKA.md](docs/REKA.md) | the design brief (Malay) |
| [CHANGELOG.md](CHANGELOG.md) | versions |

## License

[MIT](LICENSE). Copyright (c) 2026 Sasa Teguh.

## Work with Sasa Teguh

I built this project. I run [Sasa Teguh](https://sasateguh.com), a studio in Malaysia that builds websites found on Google and in AI answers, and sets up systems like this one for businesses.

[Book a call](https://sasateguh.com/book) · hello@sasateguh.com · [More from Sasa Teguh](https://github.com/sasateguh)

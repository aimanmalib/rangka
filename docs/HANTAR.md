# Submission text: Kiroween 2026 (Devpost)

> Text v6 for the owner (jury round 5, J21b: what a judge sees at each step, a settings change a judge can test, both versions of the
> student field, YouTube chapters; v5 added Best Student Project, J17, the haunted-house button and the short AI section). Paste field by field into the Devpost form at
> <https://kiroween.devpost.com/>. The owner presses Submit, or tells the hand session to. Who may write what: `docs/hantar/POLISI-AI.md`. Every number below comes from the fourth freeze,
> `docs/kiro/angka-beku.md` (`node scripts/angka.mjs --md` at commit `e57fc3c`, 3 December 2026), the same numbers the README and
> the judges' page use. After that commit only the session-log and credit counts may grow. The video was rendered on 3 December
> 2026, at the third number freeze; its number card shows that day's counts, and the Kiro sessions after it are why the repository
> shows more. Other sources are listed at the end of this file.

## Checklist before Submit (a machine cannot check these)

- [ ] Rules re-read on the day of submitting (deadline, video limit, category text).
- [ ] Read every field once. Lines that speak about you and cannot be checked from the repository: your age, diploma and
      university and "Part of my work is small systems for schools and small offices" (Inspiration), "I have built booking and
      school systems before" (Pre-existing code), the studio sentence with your LinkedIn link (Best Startup Project) and the
      Best Student Project field (your student e-mail and semester are blank slots: only you fill them).
- [ ] YouTube video (`rangka-video-v3.mp4` if it exists, otherwise `rangka-video-v2.mp4`; never `rangka-video-akhir.mp4`) is **Public** and **"No, it's not made for kids"**; its link replaces the video line under "Try it".
- [ ] Blog link added under "Try it" only after you publish a post you wrote or edited yourself.
- [ ] Social Blitz: the link of the post that starts with #KiroweenHackathon26 goes in its own form field once the post is live.
- [ ] The live links open in a private window and on a phone; "Try as admin" works, and a phone that scans the Hadir projector
      QR code sees **Join this session**.
- [ ] YouTube title and description: copy them from the last section of this file.
- [ ] Repository is public with the MIT licence shown in About.
- [ ] Gallery: the eight images in `docs/hantar/galeri/`, in order, captions from `docs/hantar/GALERI.md`.
- [ ] **Submit only on the owner's word.**

---

## Project name
Rangka

## Tagline
One skeleton, two school-office apps: room booking and attendance, in Malay and English. Press X on any screen to see its bones and the Kiro session that built each one.

## Track / category
Skeleton Crew. Bonus prizes: Best Student Project (Skeleton Crew), Best Startup Project, Bonus Blog Prize, Social Blitz Prize.

## Try it
- Live app: <https://rangka.sasateguh.com/en> (Tempah: <https://tempah-rangka.sasateguh.com/en>, Hadir: <https://hadir-rangka.sasateguh.com/en>)
- Video: the YouTube link is added here after the owner uploads the video.
- Repository: <https://github.com/aimanmalib/rangka>

## About the project
<!-- huraian mula -->
## In short

Rangka means skeleton in Malay. It is the shared base for the small systems an office runs: who booked the hall, who came to the
meeting. Two apps are built on it. **Tempah** books rooms and equipment. **Hadir** takes attendance. Both run on a phone, in Malay
and English.

Press **X** on any screen and the skeleton shows itself. Yellow lines mark every shared part, with the spec requirement behind it,
the Kiro session that built it and what that session cost.

It is for the person who runs a school office in Malaysia, and for the developer who builds that office's next system.

## Try it in two minutes

No sign-up and no password. Each visitor gets a private copy of a fictional school. It is deleted after 24 hours.

1. Open <https://tempah-rangka.sasateguh.com/en/masuk?demo=1> and press **Try as admin**. You get a day grid with five rooms and a
   projector set.
2. Tap a cell marked **Free** and press **Confirm booking**. Open **Approvals** and approve one of the waiting bookings. The page says
   "Booking approved."
3. Press **X**, or the X-ray button in the top bar. Yellow labels name each shared part, and a panel says 56 % of the code this app
   loads is skeleton.
4. Open <https://hadir-rangka.sasateguh.com/en/masuk?demo=1> and press **Try as admin**. In the list, tap **Perhimpunan Mingguan**
   (marked **Open**), then **Projector view**. The code changes every 30 seconds. The button **Open a session** above the list
   starts a new, empty session instead.
5. Scan the QR code with your phone and press **Join this session**. Type the code. The count on the projector goes from 4/9 to 5/9.
6. Back on Tempah's sign-in page, press **Try the haunted house**. The top bar turns purple and the rooms are the Hall of Mirrors,
   the Coffin Room and the Bone Corridor. Same skeleton, same app, another tenant.

The demo keeps Malaysian time (UTC+8): earlier slots today read Not bookable, and after the last slot the grid opens on the next
open day.

## Judging criteria at a glance

**Potential Impact.** Malaysia has 10,238 government primary and secondary schools (data.gov.my, 30 June 2025). Each one has rooms
to share and attendance to take. Rangka puts both jobs on a phone, in two languages, and keeps the office's rules out of the code.
You can check that in the demo: open Settings, change Slot length from 30 to 60 and press Save. The day grid redraws with one-hour
rows. No school uses it yet.

**Technological Implementation.** Kiro wrote the product code from five specs, in 221 logged sessions. I used two Kiro surfaces:
the CLI for the build and Crew's Task Runner for one module. Two custom agents, hooks, our own MCP server and a Kiro power each did
real work; "How Kiro was used" below has the evidence.

**Design.** Two complete apps, not two screens: sign-in, roles, settings, approvals, reports, CSV export, printable QR signs, empty
states, error states and 404 pages. Tested in WebKit with the iPhone 13 profile and at 320 pixels wide.

**Innovation/Idea.** A skeleton is the part nobody sees, so this one shows itself inside the product: X-ray mode marks what is
shared, which requirement asked for it and which Kiro session wrote it. Tempah is 56 % skeleton, Hadir 48 %, counted from each app's
imports. The same code also runs a haunted house, a third organisation made from settings and seed data only.

**Presentation.** The video opens on the booking app with X-ray mode. Then it shows both apps on a phone, a phone checking in to a
projector session, three organisations on the same code, the haunted-house button, and a recorded Kiro run that generates a third
app in 8 minutes 6 seconds.

## Inspiration

I'm Aiman. I'm 23, a diploma student at Innovative University College in Malaysia, and I run Sasa Teguh, a one-person software
studio. Part of my work is small systems for schools and small offices.

They all start the same way. Sign-in. Roles. Malay and English. A settings screen, so the office can change its opening hours
without calling me. An audit log, so there is a record of who changed what.

When those rules live in the code, the office waits for a developer every time a rule changes. I wanted the shared parts built once
and the rules moved into settings.

Skeleton Crew asks for that shared base. I started an empty repository on 1 November.

## What it does

Rangka is one pnpm monorepo. The skeleton is the `packages/` folder. The apps are in `apps/`, one folder each.

**Tempah** (booking), in `apps/tempah`. Pick a room and a time on your phone and book it with one button. If someone took the slot
first, the cells turn red and say so. The service and a database trigger both refuse the overlap. An admin approves or refuses,
reads a usage report, downloads a CSV and prints a QR sign for each room.

**Hadir** (attendance), in `apps/hadir`. A code on the projector changes every 30 seconds by default. People type it on their
phones and the count on the projector goes up by itself. A teacher can also mark people by hand. The report exports to CSV.

**The skeleton** gives both apps their organisations, members and roles, sign-in, settings with defaults and limits, an audit log,
the Malay and English messages, the phone-first app shell and the one-button demo.

Each app has its own Settings screen (slots, limits, approval and rooms; the attendance code and its timing). The organisation's
name, colour, time zone and opening hours are skeleton settings, with their own form in `apps/laman`.

**X-ray.** Press X on any screen. Each yellow label reads like this: `skeleton · table · R7 · session P4b-2 · 12.99 credits`.

**A haunted house on the same code.** Tempah's sign-in page has a third button, **Try the haunted house**. It gives you a private
copy of Rumah Hantu Bukit Kabus (Misty Hill Haunted House): its own purple colour, rooms such as the Hall of Mirrors and the Coffin Room, and evening hours
from Thursday to Sunday. The app and the skeleton are the same; the organisation comes from settings and seed data.

**A third app.** `pnpm rangka baharu <name>` starts a new app on the skeleton. Kiro used it to make **Pinjam** (lending) in one
recorded run: 8 minutes 6 seconds and 5.73 credits.

## How we built it

Kiro wrote the product code. Kiro CLI runs headless on my server as the custom agent `rangka`, usually one spec task per run. A
build gate rejects any change under `apps/` or `packages/` that has no new Kiro session log beside it. The 221 logs are in
`docs/kiro/sesi/`. `docs/kiro/kredit.tsv` adds up to 1,975.08 credits.

Claude Code ran the pipeline around Kiro: task prompts, test runs, deploys, and drafts of documents such as this one.
`AI_USAGE.md` names the author of every document, and each session log lists Claude Code's small edits.

My part was the goal, the house rules, the budget and the yes or no on what goes public. The four rules in
`.kiro/steering/bahasa.md` are mine: Malay and English from day one, product-grade UI tested on an iPhone, every value an office may
change lives in settings, and small modules with the decisions written down.

## Challenges we ran into

- **Two bookings at the same moment.** The property test for "no two approved bookings of one room overlap" raced two database
  connections and failed. The libsql driver kept a lock after a busy error. Kiro rebuilt the core connection around one write queue
  per database file.
- **Daylight saving.** A reference-model property test found that a booking from 01:30 to 03:00 in New York on 10 March 2030 was
  accepted, although those slots do not exist that day. The model was right and the service was wrong.
- **Safari on iPhone.** WebKit drew my time fields as `8:00:00 PG`, with seconds, on a Malay screen, and `step=60` did not change it.
  The fields became plain 24-hour text.

## Accomplishments that we're proud of

- A judge gets a private copy of a fictional school with one button, so nobody's test spoils another's.
- 45 property test files, one or more for each of the 48 correctness properties in the specs. They caught real bugs.

## What we learned

One spec task per Kiro session is the right size. The schema task took 74 seconds and 1.43 credits. The settings task cost 8.12
credits and still needed a second session, because the first one wrote test fixtures without a user row and 26 tests failed on
foreign keys. Small tasks fail small.

Hooks are worth more than prompts. A hook that runs the right test after every file Kiro writes found the daylight-saving bug that
nobody was looking for.

## What's next

Pinjam's loan-period rules exist and are tested. Its loan screens do not exist yet. After that, what Rangka needs most is one real
office using it.
<!-- huraian akhir -->

## How Kiro was used

**Kiro IDE, CLI, Web, Crew.** Almost everything ran through Kiro CLI, headless: `kiro-cli chat --no-interactive --agent rangka`
with a narrow `--trust-tools` list, usually one spec task per call. CLI fits a server pipeline. It runs without a screen, its output
goes into the session log, and long runs resume with `--resume-id`. Kiro Crew's Task Runner built one module of the third app,
Pinjam's loan-period rules, in two runs (21.77 and 10.34 credits). The difference from CLI: Crew split the task file into steps,
ran each step in a fresh session and committed each one. A sabotage check afterwards showed one untested boundary, a loan returned
at the exact due instant, and a normal Kiro session added that test.

**Custom agents.** Two agents, both used in Kiro CLI. `rangka` builds the product. Its resources are the steering files, every spec and the design brief.
File writes are limited to the product folders. Shell commands come from an allow-list: vitest, typecheck, lint, the language
check, `git status` and `git diff`, `pnpm install`, the generator and migration generation. When Kiro tried something outside the
list, the run refused it and Kiro said so in its report. That kept each session inside its task. The second agent, `rangka-dokumen`, keeps the same steering, hooks and MCP server but may
write only the public documents, and its shell list is read-only. It wrote the README's Kiro and AI sections, the Kiro write-up, the
blog draft and `AI_USAGE.md`, one logged session each.

**Agent hooks.** The agent runs three hooks through one script, `scripts/kait/kait.mjs`. `postToolUse` fires after every file Kiro
writes and runs only the matching check: the language-key check for message files, vitest for the package or app that changed.
`stop` runs the language check and the typecheck. 186 of the 221 session logs record the hook, and 56 of them record it reporting a
failing or timed-out check (`docs/kiro/bahagian-kiro.md`). The daylight-saving bug first appeared as
`[kait] Error: Property failed after 14 tests` in one of them.

**Spec-driven development.** Five specs, all generated by Kiro. The skeleton spec was first drafted by Claude Code in Kiro's format.
Kiro regenerated it from the code on 1 December 2026, and that session is logged like the rest
(`docs/kiro/sesi/J3-1-spec-rangka-teras-semula.md`). Kiro generated the Tempah and Hadir specs itself, requirements first in EARS
style, then design and tasks in a second session after reading the requirements back. Kiro also wrote the demo spec and the Pinjam
requirements. Tempah has 14 requirements, 16 correctness properties and 26 tasks. Hadir has 14, 19 and 36. One task is usually one
Kiro session and one commit. Hadir's 36 tasks took 51 sessions, because review findings went back to Kiro as new sessions. Compared
with vibe coding: the three concept sketches at the start were vibe coded in three sessions for about 7.5 credits, and only one was
used. One small task was built twice by Kiro on throw-away branches: both passed all 14 hidden acceptance tests on the first run;
the spec run cost 5.21 credits against 1.51 and wrote 26 tests against 7 (one task, one run each). What the specs gave me was a task small enough to
check.

**Steering docs.** Four files, always included: product, tech, structure and `bahasa` (language). The rule that paid off most is in
`bahasa.md`: no display text in code, and every Malay message key has an English twin. Kiro never wrote text into a component. It
added keys to the message files, and `node scripts/semak-i18n.mjs` checks 885 keys in 6 file pairs. The second is a hard rule in
`tech.md`: no `backdrop-filter` and no `filter: blur`. They have crashed WebKit on iPhone for me before.

**MCP.** Our own server, `packages/mcp-rangka`, with four tools: list skeleton modules, read the settings schema, read a spec's
requirements, and scaffold a screen from a spec. Kiro called them while writing the Tempah and Hadir specs, while building the
booking grid and while generating Pinjam. Spec work got cheaper: Kiro asked for the settings schema instead of reading every
package.

**Property-based testing (PBT).** Every correctness property in a spec became a fast-check test, 45 files in all. Kiro CLI does not
run the IDE's property test runner, so Kiro wrote them as ordinary test files. They found bugs the example tests missed: the libsql
lock after a busy error (two connections racing to book one room), the daylight-saving booking in New York, and a test generator
that ignored a London clock change. For each fix the log shows a sabotage check: put the bug back and the property turns red.

**Kiro powers.** `powers/rangka` packs our MCP server and two skills, `new-app` and `screen-from-spec`. It installs with
`kiro-cli powers install ./powers/rangka`. Only the V3 agent engine loads powers, so one session ran on V3. Kiro activated the
power, loaded both skills, called three of its MCP tools and corrected the skills against the real generator template. I used no
third-party power.

**Kiro inside the product.** X-ray mode reads Kiro's session logs. Each yellow label names the first session that built that part
of the skeleton and what it cost.

## Pre-existing code or work

None incorporated. The first commit is dated 1 November 2026. The repository uses open source libraries, among them Next.js,
next-intl, Drizzle ORM, libsql, better-auth, zod, fast-check, uqr, vitest, Playwright and Biome. I have built booking and school
systems before, in separate private codebases. No code, schema or assets from them are in this repository.

## Testing instructions (private field)

No account is needed. Open <https://tempah-rangka.sasateguh.com/en/masuk?demo=1> and press "Try as admin", "Try as teacher" or "Try
the haunted house". For attendance, open <https://hadir-rangka.sasateguh.com/en/masuk?demo=1> and press "Try as admin". You get your
own private copy of a fictional school, deleted after 24 hours. Press X on any screen for X-ray mode. To check in from a second
device, tap Perhimpunan Mingguan (marked Open), then "Projector view", scan the QR code with a phone and press "Join this session".
The overview page is <https://rangka.sasateguh.com/en>. All names and data are fictional.

## Best Student Project (Skeleton Crew)

I built Rangka alone and I am a student, so every member of this team is a student.

- School: Innovative University College (IUC), Malaysia
- Programme and year: Diploma in Hajj and Umrah Management, [semester or year, from you], expected to finish in March 2027
- Student email: [your student email]
- LinkedIn: <https://www.linkedin.com/in/aimanmalib>

I can send proof of enrolment if you ask for it.

> Use the version below instead ONLY if the college does not issue student e-mail addresses (the organisers ask entrants to say so
> in the form: forum threads 45959 and 45821).

```text
- Student email: my college does not issue student email addresses. Please write to the email on my Devpost account.
```

and end the field with: "I can send my student card or an enrolment letter if you ask for it."

## Best Startup Project

I am the founder of Sasa Teguh, a one-person software studio in Malaysia. Website: <https://sasateguh.com>. LinkedIn:
<https://www.linkedin.com/in/aimanmalib>. I build websites and small systems for schools and small businesses. Rangka packs the parts I rebuild for each client system into one open source base under
the MIT licence.

## Limitations

- No school uses Rangka today. The school in the demo is fictional.
- The attendance code is a plain rotating code. Someone in the room can read it out to a friend outside. Hadir does not check
  location, device or network, on purpose.
- Pinjam is not deployed. It has one screen and one tested module.
- An office cannot create its own organisation from the browser yet. It starts from the seed files, as the README shows.
- Git shows my account on every commit because the pipeline commits Kiro's work. Who wrote what is in the session logs.

## Use of AI tools

- **In the product:** none. Rangka does not call an AI model.
- **In development:** Kiro wrote the product code and the specs, through Kiro CLI (custom agents `rangka` and `rangka-dokumen`)
  and, for one module, Kiro Crew's Task Runner. Claude Code ran the pipeline around it: task prompts, test runs, deploys and the
  end-to-end test scripts. Every Kiro session is logged with its prompt and credits; Claude Code's small edits are named in each log.
- **In the documents:** Kiro's `rangka-dokumen` agent wrote the README's Kiro and AI sections, `docs/HOW-WE-USED-KIRO.md`, the blog
  draft and `AI_USAGE.md`. Claude Code assembled the video and this submission text from the repository's logs and test results.

## Built with
kiro · kiro-cli · kiro-crew · model-context-protocol · typescript · next.js · react · sqlite · libsql · drizzle-orm · drizzle-kit ·
better-auth · next-intl · zod · uqr · jsqr · csv-parse · fast-check · vitest · playwright · biome · esbuild · tsx · pnpm

## Sources for the numbers on this page

| Number | Source |
| --- | --- |
| 10,238 schools (7,778 primary + 2,460 secondary, 30 June 2025) | data.gov.my catalogue `schools_district`, rows "Malaysia / All Districts", read 21 Nov 2026 |
| 30-second code | `apps/hadir/konfig.json` → `saatPutaran` |
| 24 hours per demo copy | `.kiro/specs/demo/requirements.md` (expiry from settings, default 24 h) |
| 56 % and 48 % skeleton | `packages/aplikasi/src/xray/peratus.json`, frozen in `docs/kiro/angka-beku.md` |
| 221 logs, 1,975.08 credits (205 rows), 885 keys in 6 pairs, 45 property files, 48 properties, spec counts | `docs/kiro/angka-beku.md` (`node scripts/angka.mjs --md` at `e57fc3c`, fourth freeze) |
| 184 logs record the hook, 56 record a failing check | `docs/kiro/bahagian-kiro.md` (`node scripts/bahagian-kiro.mjs --md`) |
| 8 min 6 s and 5.73 credits for Pinjam | `docs/kiro/sesi/P12c-2-aplikasi-ketiga-pinjam.md`, `docs/kiro/kredit.tsv` |
| 74 s and 1.43 credits; 8.12 credits and 26 failing tests | `docs/kiro/sesi/P3-1-skema-db.md`, `docs/kiro/sesi/P3-2-tetapan-audit.md` |
| about 7.5 credits for three concept sketches | `docs/kiro/kredit.tsv` row P1 (16.45 = steering 0.92 + sketch K1 ~2.5 + K2/K3 ~5 + polish ~8) |
| 21.77 and 10.34 credits for Crew | `docs/kiro/kredit.tsv`, decision D94 |
| 51 sessions for Hadir's 36 tasks | `docs/HOW-WE-USED-KIRO.md`, `docs/kiro/sesi/P9-*` |
| `8:00:00 PG` | decision D8 in `docs/02-DECISIONS.md` |
| `J3-1`, 1 December 2026 | `docs/kiro/sesi/J3-1-spec-rangka-teras-semula.md` |
| two custom agents; documents by `rangka-dokumen` | `docs/kiro/angka-beku.md` (`kiro.ejen`), decision D116, `docs/kiro/sesi/J12-*` |
| 14 hidden tests, 5.21 against 1.51 credits, 26 against 7 tests | decision D118, `docs/kiro/sesi/J15-*` |

## For the owner: YouTube title and description (not a Devpost field)

Title: Rangka: one skeleton, two school-office apps (Kiroween 2026, Skeleton Crew)

Rangka is the shared base for the small systems a Malaysian school office runs. Tempah books rooms. Hadir takes attendance with a
code on the projector. Press X on any screen and the skeleton shows itself, with the Kiro session that built each part.

Try it, no password: rangka.sasateguh.com/en
Code (MIT): github.com/aimanmalib/rangka

0:00 A booking app, its skeleton, and why: 10,238 schools
0:26 Tempah: book a room, refuse a clash, approve
0:41 Hadir: a code on the projector, a check-in from a phone
0:52 X-ray: every label names a Kiro session
1:06 Rules in settings, and one button for your own haunted house
1:21 How Kiro built it: specs, a hook, a third app
1:46 The numbers, counted from the repo

(YouTube shows chapters only when each one is at least 10 seconds long; these are 11 to 26 seconds.)

Built with Kiro for the Kiroween 2026 hackathon, category Skeleton Crew. Kiro wrote the product code. No music. All names and data
in the demo are fictional. (Upload setting: mark "altered or synthetic content", because the narration uses a voice clone.)

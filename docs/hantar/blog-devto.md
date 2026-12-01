---
title: "One skeleton, two school apps: building Rangka with Kiro"
published: false
tags: kiro, kiroween, nextjs, typescript
---

<!-- Draft for the owner to publish on dev.to. Drafted by Claude Code from the repository's logs; the owner edits it before publishing.
     Every number comes from docs/kiro/angka-beku.md (frozen set) and is sourced at the end of the submission text in docs/. Replace the two links at the end once the video and the public repo exist. -->

*This post is part of the Kiroween 2026 hackathon (category: Skeleton Crew). Claude Code drafted it from the repository's logs and I edited it.*

Every small system I build for a school or a small office starts with the same five parts: sign-in, roles, Malay and English,
a settings screen so the office can change things without calling me, and an audit log so there is a record of who changed what.

Malaysia has 10,238 government primary and secondary schools (data.gov.my, June 2025). Each one has rooms to share and
attendance to take. For Kiroween's Skeleton Crew category I built those five parts once, as **Rangka** ("skeleton" in Malay), and
put two different apps on top: **Tempah** books rooms, **Hadir** takes attendance with a code on the projector.

## One spec task, one Kiro session, one commit

Kiro CLI runs headless on my server, one spec task per run:

```bash
kiro-cli chat --no-interactive --agent rangka --trust-tools=fs_read,fs_write,glob,grep,@rangka "<task prompt>"
```

A second agent, Claude Code, writes the task prompts, reviews each change and runs the tests. It also drafted the first spec, which
Kiro regenerated from the code on 1 December 2026 (session `J3-1`). My build gate refuses any change to
`apps/` or `packages/` that comes without a new session log. There are 189 of them now, each with the prompt, the model, the time,
the credits and the files Kiro touched.

The size of the task matters more than the prompt. The database schema task took 74 seconds and 1.43 credits. The settings task
cost 8.12 credits and still needed a second session, because the first one wrote test fixtures without a user row and 26 tests
failed on foreign keys. Small tasks fail small, and the failure is easy to read.

Compare that with how I started. The three concept sketches were vibe coded in three sessions for about 7.5 credits (15.5 with polish), and I used
one of them.

## Hooks that run the right test after every write

The custom agent `rangka` has a `postToolUse` hook. After each file Kiro writes, it runs only the check that matches that file:
the Malay/English key check for message files, vitest for the package that changed. The `stop` hook runs the key check and the
typecheck when the session ends.

The house rule in my steering file is simple: no display text in code, and every Malay key has an English twin. Kiro followed it
for 859 keys. The hook is what made it stick: a missing English key shows up as a hook line in the same session, not in a review a
day later.

## What Kiro got wrong, and how we caught it

Every correctness property in the specs became a fast-check test. Forty-five property test files later, these are the bugs they
found:

- **Two bookings at the same moment.** "No two approved bookings of one room overlap" raced two database connections and failed.
  The libsql driver kept a lock after a busy error. Kiro rebuilt the connection around one write queue per database file.
- **A booking that does not exist.** A reference-model test found that 01:30 to 03:00 in New York on 10 March 2030 was accepted,
  although those slots do not exist on a daylight-saving day. The model was right and the service was wrong. I did not go looking
  for it: it appeared as `[kait] Error: Property failed after 14 tests` in a hook line during an unrelated session.

For each fix, the log shows a sabotage check: put the bug back and the property turns red.

## Press X

The part I like most is in the product itself. Press X in either app and yellow measuring lines mark every part that comes from the
skeleton, with the spec requirement and the Kiro session that built it, read from the session logs. A script counts the code each
app loads: Tempah is 57 % skeleton, Hadir 49 %.

And a third app is one command away. Kiro ran `pnpm rangka baharu pinjam` and gave the new app its spec requirements and first screen in one
recorded run: 8 minutes 6 seconds, 5.73 credits.

## Try it

- Live demo: <https://rangka.sasateguh.com/en>: press "Try as admin", no password, your own fictional school.
- Code: <https://github.com/aimanmalib/rangka> (MIT).
- Video: the YouTube link goes here once it is up.

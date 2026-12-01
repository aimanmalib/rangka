# Kiro web session kit (15 minutes, optional)

Every Rangka code session so far ran headless in the Kiro CLI, with logs in `docs/kiro/sesi/`. No session ran in Kiro on the web
(app.kiro.dev), so the documents say it was not used. This kit is a script for one short task that the project owner runs himself on
the web, with the same Kiro account that holds the Kiroween credits.

It is optional. If it does not happen, nothing else changes. Deadline: 3 December 2026, 12:00 Malaysia time (UTC+8). After that the
documents keep saying Kiro on the web was not used.

## Before you start

The task to paste, word for word:

```
In apps/tempah the bottom navigation label "My bookings" is cut to "My bookin…" at 390 px wide. Fix it so the full label shows at 320 px and 390 px in English and Malay without horizontal overflow. Follow .kiro/steering. Add or update a test.
```

Where the diff should land (files opened by the document agent):

- The label text: `apps/tempah/mesej/en.json` ("My bookings") and `apps/tempah/mesej/ms.json` ("Tempahan saya"), both under `tempah.tab.saya`.
- The component that renders the bar: `packages/ui/src/kerangka/NavRangka.tsx`, passed through `apps/tempah/src/kerangka/NavRangkaTempah.tsx`.
- Likely cause, not proven: in `packages/ui/src/kerangka/nav.module.css` the `.label` rule sets `white-space: nowrap`, `overflow: hidden` and `text-overflow: ellipsis`, and each item gets an equal share of the width. The cause has not been measured in this repository yet.
- Existing tests nearby: `packages/ui/src/kerangka/NavRangka.test.tsx`.

## The session

| Min | Step | What to do |
|---|---|---|
| 0-2 | Sign in | Sign in at app.kiro.dev with the same account. Note the time and the credits shown. |
| 2-4 | Connect | On the repository connection screen, connect the GitHub repository `aimanmalib/rangka`. |
| 4-6 | Task | Start a new task and paste the text above. |
| 6-10 | Pull request | Let Kiro work and open a pull request. |
| 10-13 | Read the diff | Check: label text comes from the message files, in both `ms.json` and `en.json`. No raw colours outside `packages/ui/tokens.css`. A test is added or changed. No `backdrop-filter` or `filter: blur`. |
| 13-14 | Merge | Merge only if the checks in the pull request are green. |
| 14-15 | Close | Note the time and the credits again. |

## After the session

- Put a text file named `rangka-web.txt` in the owner's file drop. Line 1 is the pull request link. Then four lines: start time, end time, credits before, credits after.
- The builder writes the session log `docs/kiro/sesi/WEB-1-*.md` from that file only, adds the credit row to `docs/kiro/kredit.tsv` and runs the repository gate.
- The log says plainly that the owner ran this session in Kiro on the web.

## Rules that still apply

- Same Kiro account only. No other AI tool on this task.
- Do not paste secrets, `.env` content or passwords into the web session.
- The documents mention Kiro on the web only if the log exists.
- If you record the screen: Do Not Disturb on, mail and banking tabs closed, no `.env` files or terminal history on screen.

# Kiro IDE session kit (about 90 minutes, optional)

Every Rangka code session so far ran headless in the Kiro CLI (`kiro-cli chat --no-interactive --agent rangka`, logs in
`docs/kiro/sesi/`). Three Kiro surfaces exist only in the **Kiro IDE**: the guided spec workflow, the automatic property-based test
(PBT) runner, and "explain this" on code. This kit is a script for one recorded IDE session by the project owner that continues the
third app, **Pinjam** ("Lend"), which the CLI generated in session P12c-2.

If there is no time for it, nothing else changes: the video uses the recorded terminal session of P12c-2 instead.

## Before you press record (10 min)

1. Install the Kiro IDE and sign in with the **same Kiro account** that holds the Kiroween credits. Do not use another account.
2. Clone the private repository and install: Node 22, then `pnpm install` in the repo root. Create a branch:
   `git switch -c ide/pinjam`. Do not commit to `main`; the builder merges the branch after the gate passes.
3. Screen hygiene (the recording may appear in a public video): turn on Do Not Disturb, close mail, chat and banking tabs, hide the
   desktop, never open `.env` files or terminal history. Use a 1920 × 1080 window and an editor font of at least 16 px.
4. Start a screen recorder (macOS: Shift-Cmd-5, "Record Entire Screen"; Windows: Xbox Game Bar or OBS). Microphone off: the video
   gets its narration later.

## The session

| Min | Step | What to do in the IDE | What the camera should see |
|---|---|---|---|
| 0–3 | Credits and clock | Open the Kiro account panel and show credits used. Note the time. | Credits before the session |
| 3–10 | The repo Kiro already knows | Open the Kiro panel: steering (`.kiro/steering/`), specs (`tempah`, `hadir`, `demo`, `rangka-teras`, `pinjam`), hooks (`.kiro/hooks/`), MCP server `rangka` (`.kiro/settings/mcp.json`). | Kiro listing steering, specs, hooks and the `rangka` MCP tools |
| 10–30 | Spec: design with correctness properties | Open `.kiro/specs/pinjam/requirements.md` (written by Kiro in P12c-2). In spec mode ask: *"Add a requirement R4 for stock: each item has a quantity owned; a loan takes one or more; a return gives them back. Then write design.md with a Correctness properties section and tasks.md."* Accept or edit what it proposes. | The guided spec flow: requirements → design → tasks |
| 30–55 | One task with property-based tests | Run the first task (a pure stock module, for example `apps/pinjam/src/domain/stok.ts`, no database). Let Kiro run the PBT runner on the properties, such as *available = owned − on loan, never below zero* and *borrow then return leaves availability unchanged*. If a property fails, let Kiro show the counter-example and fix it. | PBT runner output, a counter-example if one appears, the fix |
| 55–65 | Explain a test | Open `apps/tempah/src/domain/bertindih.property.test.ts` (overlapping bookings) and use "explain" on the first property. | Kiro explaining in plain words why two bookings may never overlap |
| 65–75 | A hook catches a missing translation | In `apps/pinjam/mesej/en.json` delete one key and save. The IDE hook `semak-i18n` reports the BM/EN mismatch. Undo and save again: the hook is clean. | The hook message, then the clean run |
| 75–85 | Checks | In the terminal: `node scripts/semak-i18n.mjs`, `pnpm -s typecheck`, `pnpm -s vitest run apps/pinjam`. | Green output |
| 85–90 | Close | Show credits again and the time. Commit on `ide/pinjam` and push the branch. Stop recording. | Credits after the session |

## After the session (5 min)

- Put the recording in the owner's file drop with a name such as `rangka-ide-pinjam-<YYYY-MM-DD>.mp4`.
- Add a text file beside it with four lines: start time, end time, credits before, credits after.
- The builder then writes the session log (`docs/kiro/sesi/`), adds the credit row to `docs/kiro/kredit.tsv`, runs the gate on the
  branch and merges it. The log says plainly that this session was run by the owner in the IDE.

## Rules that still apply

- Invented data only: no real people, schools, brands or logos in what you type or show.
- Every visible string goes in `mesej/ms.json` and `mesej/en.json`; owner-editable numbers and lists go in `konfig.json`.
- No `backdrop-filter` and no blur filters (they crash Safari on iPhone).
- Do not paste API keys or passwords into the chat.

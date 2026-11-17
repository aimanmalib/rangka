# P7-6 — review fixes for the Tempah booking bar (task 17)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T20:06:57Z → 2026-11-17T20:10:54Z
- **Kiro session:** `~/.kiro/sessions/cli/99638cf2-7fb5-4789-991e-6e2e1b00f2ea` (`scripts/kiro-sesi.sh "Task P7-6"` before `/usage`)
- **Credits:** **1.28** (`/usage` kiroween-26: 266.78 → 268.06 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (6 hook lines: i18n OK after each message file, vitest OK after the
  component and CSS writes, `stop` i18n + typecheck OK), allow-listed shell.
- **Files written by Kiro:** `apps/tempah/src/komponen/BarTempah.tsx`, `apps/tempah/src/komponen/barTempah.module.css`,
  `apps/tempah/mesej/{ms,en}.json` (`ringkas` uses a `<masa>` rich-text tag so the range stays on one line).
- **Edited by Claude Code (orchestrator):** this log and `kredit.tsv`.

## Checks run by Claude Code (orchestrator)
- WebKit again (`state/tangkap/p76.py`, same flow): the clear button sits on one line and sizes to its label, the summary reads
  "Tempah Bilik Seni, 11:00–12:00" on one line, buttons 44 px tall; booking, clash and pengguna results the same as P7-5; no overflow
  at 320, 390 and 1440 px.

## Prompt

```text
Task P7-6 (Rangka): review fixes for task 17 (booking bar), measured in WebKit iPhone 13 screenshots. Only touch `apps/tempah/src/komponen/BarTempah.tsx`, `apps/tempah/src/komponen/barTempah.module.css` and, if needed, `apps/tempah/mesej/{ms,en}.json`. Do not start task 18.

1. The clear button breaks inside the word on a 390 px phone ("Kosongk" / "an") because `.aksi` gives it `minmax(0, 1fr)` and the shared button allows `overflow-wrap: anywhere`. Make the clear button size to its label (e.g. `grid-template-columns: auto minmax(0, 1fr)`) and keep its label on one line, while the confirm button takes the rest. At 320 px both must still fit with no horizontal overflow.
2. The summary line "Tempah Bilik Mesyuarat, 11:00–12:00" splits the time range over two lines ("11:00–" / "12:00"). Keep the time range together (the range in its own element with `white-space: nowrap`, for example through `t.rich` with a tag in the message, identical keys in both message files); the resource name may still wrap.
3. The bar takes about a third of the phone screen. Tighten it a little: smaller gap between the summary, the title field and the buttons on phones (tokens only), without making any touch target smaller than 44 px.

Tokens only, no raw hex, no `backdrop-filter`/`filter: blur`. Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs` and fix until they pass. List every file you changed.
```

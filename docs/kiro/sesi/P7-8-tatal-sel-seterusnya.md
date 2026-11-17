# P7-8 — keep the next row visible after a tap, so a selection can be extended without scrolling (Tempah task 17)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T21:07:10Z → 2026-11-17T21:16:49Z
- **Kiro session:** `~/.kiro/sessions/cli/98c67e8d-38c0-4352-9c57-1520bd388d20` (`scripts/kiro-sesi.sh "Task P7-8"` before `/usage`)
- **Credits:** **1.26** (`/usage` kiroween-26: 272.46 → 273.72 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (8 hook lines: 8 OK, 0 "problems" fixed by Kiro in the next write; `stop` i18n + typecheck OK), allow-listed shell.
- **Files written by Kiro:** `apps/tempah/src/komponen/{tatal.ts,tatal.test.ts,PapanTempah.tsx}` (`gabungKawasan`).
- **Edited by Claude Code (orchestrator):** this log, `kredit.tsv`, `docs/02-DECISIONS.md` (D24). No product code. Kiro's own `vitest` call was refused again (same reason); Claude Code ran it: 8 tests pass.

## Checks run by Claude Code (orchestrator)
- WebKit 320×640: after one tap the next cell of the same resource is fully visible above the bar (y 398–442, bar top 450),
  the second tap extends to "Book Meeting Room, 10:00–11:00" without a manual scroll; no page overflow at 320/390/1440 px.

## Prompt

```text
Task P7-8 (Rangka): one follow-up to P7-7 in the Tempah booking grid. Only touch `apps/tempah/src/komponen/PapanTempah.tsx`, `apps/tempah/src/komponen/tatal.ts` and `apps/tempah/src/komponen/tatal.test.ts`. Do not start task 18.

Measured in WebKit at 320x640: after tapping a free cell, the effect scrolls it just above the sticky bar, but the cell in the next row of the same resource (the one the user taps to extend the selection) stays hidden under the bar, so extending needs a manual scroll.

Fix: when the scroll target is the last tapped cell (not a clash), also keep the cell below it visible when it exists: find the element with `data-sel="<sumberId>:<indeks+1>"` and use the union of both rectangles (top of the tapped cell, bottom of the next cell) as the area passed to `jarakTatal`. If the union is taller than the space, `jarakTatal` already aligns the top, so the tapped cell stays visible. Put the union in a small pure helper in `tatal.ts` (e.g. `gabungKawasan(a, b | null)`) with unit tests (with and without a next cell). Clash targeting stays as it is.

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s typecheck`, `pnpm -s lint` and `pnpm -s --filter @rangka/tempah exec vitest run src/komponen` and fix until they pass. List every file you changed.
```

# P7-7 — review fixes: booking bar flush with the screen bottom, one panel, chosen cell kept in view (Tempah task 17)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T20:34:03Z → 2026-11-17T20:50:19Z
- **Kiro session:** `~/.kiro/sessions/cli/a77fcfe2-042e-460a-aff2-04cdd2f00c82` (`scripts/kiro-sesi.sh "Task P7-7"` before `/usage`)
- **Credits:** **4.40** (`/usage` kiroween-26: 268.06 → 272.46 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (385 hook lines: 13 OK, 11 "problems" fixed by Kiro in the next write; `stop` i18n + typecheck OK), allow-listed shell.
- **Files written by Kiro:** `packages/ui/src/kerangka/kerangka.module.css` (`--ofset-bawah`), `apps/tempah/src/komponen/{BarTempah.tsx,barTempah.module.css,PapanTempah.tsx,GridSlot.tsx,gridSlot.module.css}`, new `apps/tempah/src/komponen/tatal.ts` + `tatal.test.ts`.
- **Edited by Claude Code (orchestrator):** this log, `kredit.tsv`, `docs/02-DECISIONS.md` (D24). No product code. Kiro's own `vitest` call was refused (not allow-listed in non-interactive mode); the hook ran vitest after each write and Claude Code ran the suite afterwards.

## Checks run by Claude Code (orchestrator)
- WebKit iPhone 13 (`state/tangkap/p77.py`, `next dev` on the demo DB): bar bottom edge = viewport bottom (664/664; before: 599/664);
  first-row and last-row selections stay visible above the bar; after a clash the cell labelled "Bertindih" is fully visible
  (y 309–406, bar top 444) and the red message sits inside the panel; success leaves a 47 px panel with the message only.

## Prompt

```text
Task P7-7 (Rangka): review fixes for task 17 (booking bar on the Tempah day grid), measured in WebKit iPhone 13 and 320 px screenshots. Do not start task 18. Only touch: `packages/ui/src/kerangka/kerangka.module.css`, `apps/tempah/src/komponen/BarTempah.tsx`, `apps/tempah/src/komponen/barTempah.module.css`, `apps/tempah/src/komponen/PapanTempah.tsx`, `apps/tempah/src/komponen/GridSlot.tsx`, `apps/tempah/src/komponen/gridSlot.module.css`, a new `apps/tempah/src/komponen/tatal.ts` with its test `apps/tempah/src/komponen/tatal.test.ts`, and if needed `apps/tempah/mesej/{ms,en}.json` (identical keys in both).

Problems measured:
A. The sticky bar floats 64 px above the bottom of the phone screen: `.lekat` uses `bottom: calc(var(--tinggi-nav) + env(safe-area-inset-bottom))`, but the Tempah organisation layout renders `KerangkaAplikasi` WITHOUT `nav`, so there is no bottom navigation and grid rows show through the gap under the bar.
B. After a clash, the red result notice is a separate box stacked above the bar; together they cover about half the iPhone 13 screen and the clash cell (label "Bertindih") is hidden underneath. At 320 px the bar that appears covers the cell that was just tapped (its "Dipilih" label is not visible, and extending the selection needs a manual scroll).
C. Booking titles in the grid break inside a word on a phone ("Jawatankua" / "sa") because the cell uses `overflow-wrap: anywhere`.

Fixes:
1. Shell (packages/ui kerangka.module.css): expose one custom property for things fixed or sticky to the bottom, e.g. `--ofset-bawah`: `0px` on `.kerangka`, `var(--tinggi-nav)` on `.badan` (only exists when there is a nav), `0px` on `.badan` from 1024 px. Comment it. Do not change how the shell looks.
2. `barTempah.module.css`: `.lekat` bottom = `calc(var(--ofset-bawah, 0px) + env(safe-area-inset-bottom))`; drop the 1024 px override that the property now covers.
3. One panel: the result message goes INSIDE the bar panel (a slim line with the inset colour stripe, no own border/box) above the summary; the panel border/background moves from `.bar` to the sticky wrapper and is applied only when there is a selection or a message (keep the `aria-live` region always mounted, empty otherwise, so nothing visible renders with no selection and no message). While the red clash message is shown, do not also show the separate `konflikPetunjuk` line (it says the same thing); show the hint only when there is a conflict and no message. Keep every touch target at least 44 px; tighten phone spacing with tokens only.
4. Keep the chosen cell visible above the bar (WebKit ignores scroll-margin here, so JS): in `tatal.ts` write a pure function, e.g. `jarakTatal(sel: {atas:number; bawah:number}, ruang: {atas:number; bawah:number}, jarak: number): number`, returning how far to scroll the window (positive = down) so the cell sits between `ruang.atas + jarak` and `ruang.bawah - jarak`, 0 when it already does; when the cell is taller than the space, align its top. Unit tests in `tatal.test.ts` (below, above, already visible, too tall). In `GridSlot.tsx` give every grid cell element a `data-sel="<sumberId>:<indeks>"` attribute. In `PapanTempah.tsx` keep a ref to the bar wrapper (pass it to `BarTempah`, e.g. a `rujukan` prop or forwardRef) and remember the last tapped cell; in a `useEffect` after the selection or the clash range changes, pick the target cell (the first cell inside the clash range for a clash, else the last tapped cell), measure it with `getBoundingClientRect`, use as space top the height of the sticky top bar (read the inherited CSS custom property `--tinggi-bar` from the bar wrapper with `getComputedStyle`, fallback 0) and as space bottom `Math.min(window.innerHeight, barRect.top)`, and call `window.scrollBy({ top, behavior })` with `behavior: "auto"` when `prefers-reduced-motion: reduce`, else `"smooth"`. The spacing value comes from a token-sized constant read from CSS (e.g. `--ruang-1` via getComputedStyle) or a named constant in `tatal.ts`, not a magic number in the component.
5. `gridSlot.module.css`: booking titles and headers wrap at word boundaries: `overflow-wrap: break-word` instead of `anywhere` (keep no horizontal overflow at 320 px).

Tokens only, no raw hex, no `backdrop-filter` or `filter: blur`, no text in JSX (messages files only). Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs` and `pnpm -s --filter @rangka/tempah exec vitest run src/komponen src/domain` and fix until they pass. List every file you changed.
```

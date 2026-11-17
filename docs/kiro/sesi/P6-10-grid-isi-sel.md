# P6-10 — Tempah day grid: cell fill, contrast, column widths, strip re-scroll

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T15:21:45Z → 2026-11-17T15:29:09Z
- **Kiro session:** `~/.kiro/sessions/cli/6753e185-67ca-4c55-83b1-83c86c0af631`
- **Credits:** **2.30** (`/usage` kiroween-26: 204.98 → 207.28 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (`postToolUse` ran the Tempah vitest suite after every write, `stop` ran i18n + typecheck), allow-listed shell (Kiro ran vitest, typecheck, lint itself).
- **Files written by Kiro:** `apps/tempah/src/komponen/{gridSlot.module.css,JalurSkrol.tsx,JaluTarikh.tsx,GridSlot.tsx}`

## Why
Claude's WebKit screenshots of the P6-9 result showed four problems. The state colour sat on a 44 px span, leaving white gaps in taller rows. Approved text contrast was 4.18:1. Only two sumber columns were visible at 390 px. At 1440 px the time column stretched to 154 px when only two sumber were shown. Claude also expected the date-strip effect would not re-run on client navigation. Claude's first guess that the wrong element scrolled was itself measured wrong (scrollLeft 154, item visible), so that point of the prompt was narrowed before the session started.

## Result
State colours moved to the `td` with `:has()`, and the stripes became inset box-shadows. Continuation rows hide the shared border with `border-bottom-style: hidden`. Approved text is `--papan` on `--hijau-ok-tint` with a `--hijau-ok` stripe. Cells are 9–11ch, and the time column is `width: 1%`. `JalurSkrol` re-runs when the date changes; Kiro added a `biome-ignore` with a reason because the dependency is not read inside the effect. Hook log: 9 lines, all OK.

## Prompt

```text
Task P6-10 (Rangka): follow-up to P6-9 on the Tempah day grid (`apps/tempah/src/komponen/GridSlot.tsx`, `gridSlot.module.css`, `JalurSkrol.tsx`, `JaluTarikh.tsx`). The orchestrator measured WebKit screenshots (iPhone 13, 320 px, 1440 px) of the P6-9 result. Fix exactly these:

1. Cell background does not fill the cell. When a row is taller than 44 px (a two-line title in another column), the state box (`.sel` span) stays 44 px and a white gap shows under free/booked cells; the row border also shows as a white line between free cells. Move the state colour to the table cell itself with `:has()` in `gridSlot.module.css` (WebKit supports it), e.g. `.grid td:has(> .bebas) { background: var(--kapur-2); }`, same for approved, pending (including the 4 px `--pensel` stripe as the td's inline-start border or an inset box-shadow), not bookable. The span keeps text and layout only. Remove the `::after` 1 px seam cover: for a cell whose next row continues the same booking, hide the shared row border with `border-bottom-style: hidden` on that td (works with `border-collapse: collapse`). Keep the sticky time column background as it is.
2. Contrast. `--hijau-ok` text on `--hijau-ok-tint` is 4.18:1 (measured), below WCAG AA 4.5:1 for 13 px text. Approved booking text = `--papan` on `--hijau-ok-tint`, bold, plus a 4 px `--hijau-ok` inline-start stripe so approved and pending differ by tint AND stripe colour without reading. Do not add new colour tokens.
3. Column widths at 390 px: only 2 sumber columns are fully visible (the first column grows to ~120 px because `.sel` has `max-width: 16ch`). Set the sumber cell box to `min-width: 9ch; max-width: 11ch` so headers and titles wrap, aiming for the time column + 3 sumber columns fully visible at 390 px (page still must not overflow).
4. At 1440 px with only 2 sumber (type filter), the time column stretches to ~154 px because the table has `min-width: 100%`. In the grid class let extra width go to the sumber columns, not the time column (e.g. give the first column `width: 1%` with the existing min/max custom properties, or drop the table's 100% min width for the grid only). Sumber columns may then be wider than 11ch on desktop — the max-width in point 3 applies below 1024 px only.
5. Date strip: the scroll on load works (measured: scrollLeft 154 at 390 px for the 7th day). But client navigation between dates keeps `JalurSkrol` mounted, so the effect (empty dependency list) does not run again. Pass the selected date to `JalurSkrol` as a prop and use it as the effect dependency. Still `scrollLeft` only, no `scrollIntoView`, no smooth scrolling.

Constraints as before: tokens only, no raw sizes/colours, no `backdrop-filter`/`filter: blur`/gradients/ALL-CAPS/emoji, text from mesej files, files < 300 lines, never copy from `apps/laman`.

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s vitest run --project @rangka/tempah`, then `pnpm -s typecheck`, then `pnpm -s lint`; fix until all pass. List every file you changed.
```

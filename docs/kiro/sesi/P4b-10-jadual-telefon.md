# P4b-10 — Phone-friendly table: title outside the scroll region, sticky first column, overflow hint

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep --model claude-sonnet-4.5` (model `claude-sonnet-4.5`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T08:25:38Z → 2026-11-17T08:33:08Z
- **Credits:** **3.27** (`/usage` kiroween-26: 49.06 → 52.33 of 4000).
- **Kiro features used:** custom agent `rangka` (prompt, steering + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Why:** the reviewer rejected P4b because, on the phone, the table caption was cut inside the scroll region, the last column was hidden
  with no sign of scrolling, and room names wrapped onto three lines (D14).
- **Files written by Kiro:** `packages/ui/src/komponen/Jadual.tsx`, `jadual.module.css`, `Jadual.test.tsx`, new `PetunjukSkrol.tsx`,
  `petunjukSkrol.ts`, `petunjukSkrol.test.ts`; `apps/laman/src/app/[locale]/komponen/page.tsx`; `apps/laman/mesej/ms.json`, `en.json`
  (new key `komponen.jadual.petunjukSkrol`).

## Hooks — what they printed (quoted from `KAIT_LOG`)
- While the files were being written, the checks failed in between, as expected: `jadual.module.css [kait] vitest packages/ui: problems`
  (the test still looked for `<caption`), `ms.json [kait] i18n: problems` (EN key not yet added), `Jadual.tsx … problems`.
- After the last writes: `en.json [kait] i18n: OK`, `Jadual.test.tsx [kait] vitest packages/ui: OK`, `Jadual.tsx [kait] vitest packages/ui: OK`.
- `stop` (08:40:00Z, seven minutes after exit, as noted in D13): `i18n: OK` / `typecheck: OK`.

## Edited by Claude Code (orchestrator)
None in code. Claude Code wrote the prompt, this log, D14, and the credit row.

## Checks run by Claude Code (orchestrator)
`vitest --project @rangka/ui`: 17 files and 104 tests passed. `pnpm -s typecheck` is clean, `biome check packages/ui apps/laman` is clean, and
`semak-i18n` found 2 pairs and 0 problems. WebKit (iPhone 13 and 320 px, plus 1440 px; BM and EN) ran against `next dev` with a scratch DB on
`/komponen`. The page `scrollWidth == clientWidth` at every size. The title sits outside the region and wraps whole words ("Tempahan bilik
minggu / ini" at 320 px). The hint is visible on the phone sizes and hidden at 1440 px. After scrolling the region, the sticky room column
stays beside the Seats column (`P4b-10-jadual-*-tatal.png`). In dev mode the hint appears only after hydration, so the capture script waits
for it.

## Prompt

```text
Task P4b-10 (Rangka, fix the shared table for phones). Do not run commands yourself; the agent hooks run the checks. Follow docs/REKA.md tokens; no backdrop-filter, no filter: blur, no gradients, no hard-coded colours.

A reviewer measured `packages/ui/src/komponen/Jadual.tsx` on /[locale]/komponen in WebKit iPhone 13 (390 px) and at 320 px:
(a) the `<caption>` sits inside the horizontal scroll region, so at 320 px "Tempahan bilik minggu ini" is cut mid-word;
(b) the last column (Kerusi/Seats) is fully off-screen to the right with no sign that the region scrolls;
(c) because the table is squeezed to width:100%, room names break onto 2-3 lines ("Makmal / Komputer / 1").

Fix it like this:
1. `Jadual.tsx`: render the title OUTSIDE the scroll region: a wrapper `<div className={s.bungkus}>` containing `<p id={idKapsyen} className={s.kapsyen}>{kapsyen}</p>`, then the scroll region, then the hint (step 3). Use React `useId()` for `idKapsyen`. Drop the `<caption>`; give the `<table>` `aria-labelledby={idKapsyen}`. Keep the region a focusable `<section tabIndex={0} aria-label={labelSkrol}>` with the existing biome-ignore comment. The empty case still returns only `kosong`.
2. `jadual.module.css`: `.jadual` becomes `width: max-content; min-width: 100%` so columns take their natural width and the table overflows its region instead of squeezing. The FIRST column (th and td) is `position: sticky; left: 0; z-index: 1;` with an opaque background `var(--jadual-latar, var(--kertas))` and a right border `1px solid var(--garis)`, plus `min-width: 12ch; max-width: 18ch` so a room name wraps to at most two lines. `.kapsyen` keeps its type styles, gets `margin: 0 0 var(--ruang-1)`, normal wrapping and `overflow-wrap: anywhere`. Add `.petunjuk` (13px from the REKA.md type scale, var(--fon-badan), colour var(--lembut)) with `margin: var(--ruang-1) 0 0`, and `.petunjuk[hidden] { display: none; }`.
3. Scroll hint, only when the table really overflows: new client component `packages/ui/src/komponen/PetunjukSkrol.tsx` ("use client") that takes `teks: string` and `idKawasan: string` (the id of the scroll section — give the section `id={idKawasan}` from a second `useId()` in Jadual). It renders `<p className={s.petunjuk} hidden={!limpah}>{teks}</p>` (import the same jadual.module.css), starting hidden (server markup = hidden), and in a `useEffect` finds the section by id, sets `limpah` from a pure exported helper `perluPetunjuk(scrollWidth: number, clientWidth: number): boolean` (true when scrollWidth - clientWidth > 1), and keeps it updated with a `ResizeObserver` on the section (disconnect on cleanup; skip if ResizeObserver is undefined). Put `perluPetunjuk` in its own file `packages/ui/src/komponen/petunjukSkrol.ts` so tests can import it without React.
4. New REQUIRED prop on Jadual: `petunjukSkrol: string` (the hint text; no default text in packages/ui). Update every caller: `apps/laman/src/app/[locale]/komponen/page.tsx` passes `t("jadual.petunjukSkrol")` to both tables. Add the key `komponen.jadual.petunjukSkrol` to BOTH `apps/laman/mesej/ms.json` ("Leret ke kanan untuk lihat semua lajur") and `apps/laman/mesej/en.json` ("Swipe sideways to see every column"). Search the repo for other `<Jadual` callers and update them too.
5. Tests: update `packages/ui/src/komponen/Jadual.test.tsx` (it renders with renderToStaticMarkup): the title is rendered as a `<p id=...>` that comes BEFORE the `<section` (assert the index of the title text is lower than the index of `<section`, and the title text does not appear between `<section` and `</section>`); there is no `<caption`; the table's `aria-labelledby` equals the title's id; the hint text is present and the hint `<p>` has the `hidden` attribute in server markup; the section has an `id` that matches what the hint looks up is not needed in markup but the section must have an id attribute. Keep the existing tests passing (adapt the caption assertions). New `packages/ui/src/komponen/petunjukSkrol.test.ts`: perluPetunjuk(400, 300) true, (300, 300) false, (301, 300) false, (302, 300) true.
6. Export `PetunjukSkrol` is NOT needed from the index; keep the public API otherwise unchanged.

List every file you changed or created.
```

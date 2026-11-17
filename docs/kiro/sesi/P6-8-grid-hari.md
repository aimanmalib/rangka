# P6-8 — Tempah task 12: read-only day grid `/[locale]/o/[slug]` (slots × active sumber)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T14:10:05Z → 2026-11-17T14:25:55Z
- **Credits:** **12.46** (`/usage` kiroween-26: 185.12 → 197.58 of 4000; includes the refused V3 start below, which stopped before any model call).
- **Kiro features used:** spec-driven task (12 ticked by Kiro), the power's `screen-from-spec` skill (read as a file), MCP `@rangka/keperluan_spec`
  (R8), custom agent `rangka`, agent hooks (`postToolUse` ran the app tests on each write, `stop`), allow-listed shell.
- **Files written by Kiro:** `apps/tempah/src/app/[locale]/o/[slug]/{page.tsx,halaman.module.css}`, `src/komponen/{GridSlot,JaluTarikh,TapisJenis}.tsx`
  + CSS modules, `src/domain/paparan.ts` + test, `src/app/[locale]/page.tsx` (link to the demo grid), `konfig.json` (`tetapan.demo.slug`),
  `src/konfig.ts`, `src/servis/tempahanBaca.ts` (+ status) and its test, `mesej/{ms,en}.json`, `.kiro/specs/tempah/tasks.md`.

## V3 engine refused (measured)
- First start 14:09:07Z with `--agent-engine v3 … kiro_powers` (to load the installed power) stopped at once:
  `Error: agent "rangka" needs upgrading for this agent engine, stopping (exit 4)` (agent server KAS 0.66.70). `kiro-cli agent upgrade --dry-run`
  skips `rangka.json` as "out of sync" — also for the P5b version of the file, so it is not caused by this slice's edit. The session ran on
  V2 instead and read `powers/rangka/skills/screen-from-spec/SKILL.md` directly. Follow-up in P7 (agent format for V3).

## What Kiro reported
- It did not use `cipta_skrin` (that tool scaffolds `src/app/[locale]/<skrin>`, the page lives at `o/[slug]`). `GridSlot` is built on the
  shared `Jadual` (caption outside the scroll region, sticky time column). Open item it flagged: the date strip always starts at today, so a
  selected date far down the strip can be off-screen (seen in the 320 px screenshot) — P7.
- One full-suite run had a 60 s timeout in `isolasi.property.test.ts` on the loaded host (~400 s run); the file passes alone in ~4 s.

## Checks run by Claude Code (orchestrator)
- `vitest --project @rangka/tempah`: 24 files, 209 tests passed (32 s). typecheck, lint clean; `semak-i18n` 0 problems; `pagar semak` LULUS.
- Seeded a scratch DB (`pnpm seed`: 2 organisations, 7 users; Tempah 6 sumber, 12 tempahan) and ran `next dev` on port 3105:
  `/en` 200, `/ms/o/sk-cempaka-biru` 200, `?jenis=makmal` 200, unknown slug 404.
- WebKit iPhone 13, 320 px and 1440 px for six URLs (BM/EN grid, closed Sunday, type filter, home, unknown slug):
  `scrollWidth == clientWidth` on all 18. No raw hex, `backdrop-filter` or blur in the new CSS.

## Prompt

```text
Task P6-8 (Rangka): implement task 12 of `.kiro/specs/tempah/tasks.md` — the READ-ONLY day grid page `apps/tempah/src/app/[locale]/o/[slug]/page.tsx` — following `design.md` ("Day grid page, phase P6") and requirements R4, R5, R8. Read `powers/rangka/skills/screen-from-spec/SKILL.md` and follow it (you may call `@rangka/keperluan_spec` for spec `tempah`; call `@rangka/cipta_skrin` only if it fits — the page must end up as described here). Tasks 1–11 are done: reuse `src/lib/pelayan.ts` (`dapatDb`), `src/servis/tetapan.ts`, `src/servis/sumber.ts`, `src/servis/tempahanBaca.ts`, `src/domain/{slot,hari,waktu}.ts`, teras settings (`zonMasa`, `waktuOperasi`) and `@rangka/ui` components (`KerangkaAplikasi`/`BarRangka`, `GarisUkur`, `KeadaanKosong`, `KeadaanRalat`, `PetunjukSkrol`, `Butang`); never copy code from `apps/laman` (duplicate-code gate) — import from packages.

The page (server component, no session, P6 = view only):
- Resolve the organisation by slug (unknown → `notFound()`), read skeleton + Tempah settings, active sumber (optional `?jenis=<type>` filter), the local date from `?tarikh=YYYY-MM-DD` (default: today in the organisation's `zonMasa`; outside the bookable range or malformed → today), derive slots with `janaSlot` and each cell's state with `keadaanSlot` from `senaraiTempahanHari`. The current instant is read once at the top of the request and passed down.
- Layout (docs/REKA.md, concept `konsep/k1/index.html` Tempah panel): the skeleton bar (organisation name + BM/EN switch), a `GarisUkur` label marking the app area, h1 = the date in the user's locale, a date strip (links for today … the days-ahead setting; the current one marked with `aria-current="date"`), type filter chips (links, from the settings' resource types, labels in the user's locale), then the grid: rows = slots (time in the organisation's zone, `tabular-nums`), columns = active sumber (name in the user's locale). Cell states with a TEXT label, never colour alone: free (`tempah.slot.kosong`), taken (the booking title, or `tempah.slot.ditempah` if none; a pending booking also shows `status.menunggu`), not bookable / past (muted). No booker names (P7). Closed day → `KeadaanKosong` with a translated message. No sumber of that type → `KeadaanKosong`.
- Phone first: the page never overflows at 320 px (`scrollWidth <= clientWidth`); the grid scrolls sideways inside its own container with a visible caption outside the scroll region and the time column sticky (the same idea as decision D14 in packages/ui `Jadual`); touch targets ≥ 44 px; focus ring `--pensel` 2 px + 2 px offset, one layer. ≥ 1024 px: content max 960 px, left aligned. Tokens from `@rangka/ui/tokens.css` only — no raw hex, no `backdrop-filter`, no `filter: blur`, no gradients, no ALL-CAPS labels, no emoji. The one motion: none needed here; respect `prefers-reduced-motion` if you add any.
- Home page `apps/tempah/src/app/[locale]/page.tsx`: keep it simple and add one clear link to the demo organisation's day grid. The demo slug comes from `konfig.json` (add `tetapan.demo.slug` = "sk-cempaka-biru" and validate it in `src/konfig.ts`), never a string in code.
- All text from `apps/tempah/mesej/{ms,en}.json` (identical keys; BM natural, not word-for-word). CSS in CSS modules next to the components (`src/komponen/GridSlot.tsx`, `JaluTarikh.tsx`, `TapisJenis.tsx` + `*.module.css`); keep each file under 300 lines.
- Pure helpers (parse/clamp `?tarikh`, build the date strip, build the grid rows) go in `src/domain/` or `src/lib/` with unit tests (vitest; no React rendering needed). Do not assert default setting numbers.
- Tick task 12 in `tasks.md` when tests pass.

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s vitest run --project @rangka/tempah`, then `pnpm -s typecheck`, then `pnpm -s lint`, then `node scripts/semak-i18n.mjs`; fix until all pass. The orchestrator will take WebKit iPhone 13 and 320 px screenshots and report back. List every file you created or changed.
```

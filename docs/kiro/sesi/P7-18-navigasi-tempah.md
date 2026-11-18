# P7-18 — Tempah task 20: skeleton navigation (bottom bar on phone, left rail at >= 1024 px), approvals badge, staf e2e

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T07:22:47Z → 2026-11-18T07:54:41Z (rc 0), one run in the background. Host load average 17 → 55 during the run.
- **Kiro session:** `~/.kiro/sessions/cli/599c9f92-e06a-49de-9b37-73b15385130c` (`scripts/kiro-sesi.sh "Task P7-18"` before `/usage`)
- **Credits:** **10.96** (`/usage` kiroween-26: 348.69 → 359.65 of 4000)
- **Kiro features used:** spec-driven task (task 20 ticked by Kiro; R11), custom agent `rangka`, agent hooks (894 hook lines:
  `postToolUse` vitest/i18n after each write + the `stop` hook `i18n: OK`, `typecheck: OK`), allow-listed shell.
- **What the hooks caught:** 62 vitest timeouts in the older DB property tests (P1 model, P2, P5, P6, P9, P12, `tempahanBaca`, `status`)
  while the shared host was at load 40–55; no assertion failed. The same files pass alone afterwards (checks below).
- **Files written by Kiro:**
  - Shared shell (`packages/ui/src/kerangka/`): `namaIkon.ts` + `Ikon.tsx` (+ test) gain `kalendar`, `senarai`, `semak`; `jenis.ts`
    `ItemNavRangka.lencana?: { teks, label }` (`LencanaNav`); `NavRangka.tsx` (+ test) renders the badge — visible figure
    `aria-hidden`, full text in a visually hidden span; `nav.module.css` pill (`--pensel`, `--dakwat`, tabular figures);
    new `navAktif.ts` (+ test, moved from Laman), exported from `index.ts`; `apps/laman/src/lib/navAktif.ts` is now a one-line re-export.
  - Tempah: `konfig.json` `tetapan.navigasi` (key, path, icon, `perlu` = a `Kebenaran` flag) validated in `src/konfig.ts` (+ test);
    new `src/domain/navigasi.ts` `navigasiUntuk` (+ test, fixture list); new `src/kerangka/NavRangkaTempah.tsx`; `o/[slug]/layout.tsx`
    passes `nav` (refusal branch unchanged) and the waiting count from `bilMenunggu` as the approvals badge; `tempah.tab.menungguBil`
    in `mesej/{ms,en}.json`; the four pages lose `<TabOrg>`; `PanelTiadaAkses` loses its `tab` prop; the booking and status actions
    revalidate with `"layout"` so the badge follows (Kiro flagged this as outside the brief: layouts do not re-render on sibling navigation).
  - `.kiro/specs/tempah/tasks.md` (task 20 ticked).
- **Edited by Claude Code (orchestrator):** `git rm` of the now unreferenced `apps/tempah/src/kerangka/TabOrg.tsx`,
  `tabOrg.module.css` and `apps/laman/src/lib/navAktif.test.ts` (its tests moved to `packages/ui`; Kiro cannot delete files); the e2e
  `e2e/tempah_staf.py` (new, `--aliran staf`) and in `e2e/tempah-bar-geometri.py` invariant (b) now measures the bar against the top of
  the fixed bottom navigation (viewport bottom when there is none); this log, `kredit.tsv`, D29. No product code.

## Checks run by Claude Code (orchestrator)
- Vitest `packages/ui`, `navigasi`, `konfig`, `apps/laman/src/lib` and the eight DB test files the hook reported as timed out:
  31 files, 282/282. `pnpm -s typecheck`, `pnpm -s lint` (338 files), `semak-i18n` (0 problems), `pagar semak` LULUS.
- WebKit, one flow per call through `ujian-pelayar.sh`, dev server :3106 on `state/p6-demo.db`:
  - `--aliran staf` **12/12** (121 s): iPhone 13 ms and 320 en — bottom bar `fixed`, bottom 664/664 and 640/640, links 64 px, staf sees
    only Day + My bookings; second attempt at the same slot from a stale tab → clash, confirm disabled, panel bottom 600 = nav top 600
    (320: 576 = 576); "My bookings" tapped in the bar becomes `aria-current`, two-tap cancel → Cancelled. 1440 pentadbir (ms, en):
    rail `sticky`, 240 px at x 0, content 960 px, four items, approvals badge "1" ("Approvals 1 waiting").
  - `--aliran geometri` **22/22** (193 s) with the bottom bar; `--aliran kelulusan` **16/16**; `--aliran tetapan` **22/22**.
  - All `e2e-*` rows deleted by the script (2 + 8 + 6 bookings, 2 sumber). Screenshots `state/tangkap/P718/` + evidence folder.

## Prompt

The prompt text is kept verbatim below.

```text
Task P7-18 (Rangka): implement the layout part of task 20 of `.kiro/specs/tempah/tasks.md` in `apps/tempah` — requirement R11 (phone first: 320 px without horizontal overflow, touch targets >= 44 px, sticky confirm action, left rail at >= 1024 px with content <= 960 px). The end-to-end browser script is written by the orchestrator afterwards; do not write Playwright code.

Today the organisation pages (`/[locale]/o/[slug]` day grid, `saya`, `kelulusan`, `tetapan`) show a row of text tabs (`src/kerangka/TabOrg.tsx` + `tabOrg.module.css`) and the shell `KerangkaAplikasi` is rendered WITHOUT its `nav` prop in `src/app/[locale]/o/[slug]/layout.tsx`. Laman already uses the shared skeleton navigation (`@rangka/ui/kerangka` `NavRangka`: fixed bottom bar on phone, 240 px sticky left rail at >= 1024 px; the shell sets `--ofset-bawah` so sticky/fixed things sit above the bottom bar; see `apps/laman/src/kerangka/NavRangkaLaman.tsx`, `apps/laman/konfig.json` `navigasi`, `apps/laman/src/lib/navAktif.ts`). Tempah must use that same skeleton navigation instead of its own tab row.

What to build:
1. Navigation items in `apps/tempah/konfig.json` (validated by the zod schema in `src/konfig.ts`, no literals in code): a list `navigasi` of `{ kunci, laluan, ikon, perlu? }` — day grid (`laluan: ""`), my bookings (`/saya`), approvals (`/kelulusan`, `perlu: "urusSemua"`), settings (`/tetapan`, `perlu: "urusTetapan"`). `perlu` names a boolean of `Kebenaran` from `src/domain/izin.ts`; an item is shown only when that permission is true (pure function in `src/domain/`, e.g. `navigasi.ts`, `navigasiUntuk(kebenaran)`, with a unit test that does not assert the config's own values: build items from a fixture list and check filtering by permissions, order kept).
2. Icons: `packages/ui/src/kerangka/namaIkon.ts` + `Ikon.tsx` gain three line icons in the same style (24 px viewBox, stroke only, currentColor): `kalendar` (calendar/day grid), `senarai` (list of my bookings), `semak` (tick in a box, approvals). Keep `Ikon.test.tsx` passing and extend it for the new names.
3. Badge for the waiting count: `ItemNavRangka` (`packages/ui/src/kerangka/jenis.ts`) gains an optional `lencana?: { teks: string; label: string }` — `teks` is the short visible figure ("3"), `label` the full accessible text ("3 waiting"). `NavRangka` renders it as a small pill next to the icon on the phone bar and at the end of the row on the rail (tokens only: `--pensel` background or outline with `--dakwat` text, tabular figures, min contrast 4.5:1, no shadow, no blur), with the visible figure `aria-hidden` and the full text in a visually hidden span inside the link so the link's name is "Approvals, 3 waiting". Add a test in `NavRangka.test.tsx`. Laman passes no badge and must look unchanged.
4. `src/kerangka/NavRangkaTempah.tsx` (client component, like Laman's): maps the filtered items to `NavRangka` with the translated label (`tempah.tab.*` keys already exist: `hari`, `saya`, `kelulusan`, `tetapan`, `label`), href `/o/<slug><laluan>`, `semasa` from `usePathname()`. The active-item rule is the same as Laman's `navAktif`: move that pure function into `@rangka/ui` (e.g. `packages/ui/src/kerangka/navAktif.ts`, exported from the kerangka index, test moved with it) and make `apps/laman/src/lib/navAktif.ts` a one-line re-export so Laman's imports keep working (do not keep two copies of the logic — a duplicate check fails the build).
5. `layout.tsx` (the `ok` branch only; the refusal branch stays without navigation) passes `nav={<NavRangkaTempah … />}`. The layout computes the permissions with `kebenaran(peranan)` and, when `urusSemua` is true, the waiting count with the existing `bilMenunggu` (as `TabOrg` does today) to fill the approvals badge (`tempah.tab.menungguBil` or similar new key in both message files, ICU plural-safe, e.g. "{bil} menunggu" / "{bil} waiting"; badge only when the count > 0).
6. Remove the tab row from the four pages (`page.tsx`, `saya/page.tsx`, `kelulusan/page.tsx`, `tetapan/page.tsx`): delete the `<TabOrg … />` element and its import. You cannot delete files: leave `TabOrg.tsx` and `tabOrg.module.css` unreferenced and say so in your report; the orchestrator removes them with `git rm`. Each page keeps its own `h1`; check every page still has exactly one `h1` and the `main` landmark.
7. Content width: at >= 1024 px the page content beside the rail is at most 960 px (already in the shell's `.kandungan`; check the Tempah page column class `a.lajur` in `src/app/aplikasi.module.css` does not undo it, and that the day grid at 1440 still scrolls inside its own table container, not the page).
8. Booking bar: `komponen/barTempah.module.css` already uses `bottom: calc(var(--ofset-bawah, 0px) + env(safe-area-inset-bottom))`; with the navigation present the bar must sit directly on top of the bottom bar on phone and at the viewport bottom at >= 1024 px. Do NOT change `PapanTempah.tsx`, `BarTempah.tsx`, `tatal.ts`, `GridSlot.tsx` logic — their geometry is locked by an e2e check. If the bar needs a CSS change to work with the navigation, change only `barTempah.module.css` and say exactly what and why. If `tatal.ts` reads the panel's top edge from the sticky panel, it already accounts for anything below it; do not add the nav height there.
9. Phone details (R11): the bottom bar items are >= 44 px tall; four items at 320 px fit without horizontal overflow (labels ellipsis, never wrap the bar); the page content has room at the bottom so the last grid row and the "My bookings" list are not hidden under the bar (the shell's `.badan` padding does this — check the Tempah pages do not set their own `min-height: 100vh` or bottom padding that fights it). No `backdrop-filter`, no `filter: blur`.

Texts: every new string in `apps/tempah/mesej/{ms,en}.json` (identical keys); `node scripts/semak-i18n.mjs` must pass. CSS tokens only, no raw hex.

Tests (vitest): `navigasiUntuk` filtering (fixture list), `navAktif` (moved test), `NavRangka` badge (visible figure aria-hidden, accessible name includes the full label, no badge → unchanged markup), `Ikon` new names. Do not assert the seed or `konfig.json` values.

When done: tick task 20 in `.kiro/specs/tempah/tasks.md` ONLY IF everything above is in place (the e2e part is the orchestrator's; note that in the task line is not needed), run the vitest files you added or changed (`pnpm -s vitest run <files>`), `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`, and report the files you wrote and any check that failed. One allow-listed command per call (no `;`, `&&` or pipes).
```

# P8-2 … P8-5 — Tempah report: phone layout of the period navigation and the table (four short Kiro sessions)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Sessions (UTC, all rc 0)** — ids from `scripts/kiro-sesi.sh "Task P8-<n>"` before `/usage`:
  - P8-2 `e0593ef5-7d0d-40d8-93e1-e0b3e6141be9` 09:58:49Z → 10:06:13Z — period navigation on one row, chevron buttons on phone, table headers wrap
  - P8-3 `a0d6c26a-46a9-491f-ba6e-1b5a66a587ec` 10:13:23Z → 10:14:20Z — sticky sumber column 6.5rem
  - P8-4 `96807d46-004f-4c0f-82f5-5b7e98fff4d1` 10:20:42Z → 10:21:41Z — sumber column 5.5rem, headers `hyphens: auto`, weight 600
  - P8-5 `3521b968-c01c-4038-92a3-766f431a9bf1` 10:27:16Z → 10:28:11Z — sumber column 5rem
- **Credits:** **3.87** in total (`/usage` kiroween-26: 384.19 → 386.00 → 386.50 → 387.20 → 388.06 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (`postToolUse` on each write, `stop` hook `i18n: OK`, `typecheck: OK`), allow-listed shell.
- **Files written by Kiro:** `apps/tempah/src/app/[locale]/o/[slug]/laporan/page.tsx` (P8-2: chevron SVG `aria-hidden` + visually
  hidden "Previous"/"Next" text inside the same links) and `laporan.module.css` (P8-2…P8-5: `.pindah` grid `auto 1fr auto` at every
  width; below 640 px 44 × 44 px chevron buttons, range at `--saiz-sm` balanced; table at `--saiz-xs`, headers wrap, numeric columns
  without min-width, utilisation `min-width: 6ch`, sticky sumber column 5rem with `overflow-wrap: anywhere`, opaque `--kertas`).
  Rules at >= 640 px unchanged.
- **Edited by Claude Code (orchestrator):** `e2e/tempah_laporan.py` gained the invariant "at 390 px all five columns fit"
  (`kotakSw <= kotakCw`) after P8-3; this log. No product code.

## Why four sessions — measured by Claude Code in WebKit after each one
| After | iPhone 13 table / box (px) | 320 table / box (px) | Seen |
|---|---|---|---|
| P8-1 | 736 / 356 | 735 / 286 | "Previous" + range on one row, "Next" alone below; only the sumber column visible at 320 |
| P8-2 | 386 / 356 | 375 / 286 | navigation on one row; utilisation clipped at 390 |
| P8-3 | 376 / 356 | 353 / 286 | header words set the widths |
| P8-4 | 360 / 356 | 337 / 286 | every figure visible, last cell's right padding clipped |
| P8-5 | **356 / 356** | 333 / 286 | fits at 390; at 320 sumber + first figures visible, rest scrolls inside the box |

## Checks run by Claude Code (orchestrator), dev server :3106 on `state/p6-demo.db`, one flow per `ujian-pelayar.sh` call
- `--aliran laporan` **18/18** (113 s): staf refused with no table (iPhone 13 ms, 320 en); pentadbir week figures = oracle (1, 1.0,
  40.3, 2.5 %); month 1 booking / 1.0 h (the pending one adds nothing); previous week 0; five columns fit at 390; no page overflow, no
  target under 44 px on iPhone 13, 320 and 1440.
- Regression with the fifth nav item: `--aliran staf` 12/12 (rail count read from `konfig.json`: 5), `geometri` 22/22,
  `tetapan` 22/22, `kelulusan` 16/16. All `e2e-*` rows deleted by the scripts. Screenshots `state/tangkap/P81/` + evidence folder.

## Prompts

The prompt texts are kept verbatim below.

```text
Task P8-2 (Rangka): phone polish of the Tempah usage report you built in task P8-1 (`apps/tempah/src/app/[locale]/o/[slug]/laporan/page.tsx` + `laporan.module.css`). Measured in WebKit (iPhone 13 = 390 px, and 320 px) by the orchestrator; two layout faults, CSS/markup only, no change to the data, the service, the messages' meaning or the desktop look at >= 1024 px:

1. Period navigation. Today on a phone "Previous" and the date range share a row and "Next" wraps to a second row alone. Make it ONE row at every width from 320 px: a three-column grid `auto 1fr auto` — previous link, the range centred (may wrap to two lines, never overflow, tabular figures, smaller type step on phone than on desktop), next link. On phone (< 640 px) the two links become compact square-ish 44 × 44 px buttons showing a chevron (inline SVG, stroke currentColor, `aria-hidden`) with the existing "Previous"/"Next" text kept as the accessible name in a visually hidden span; from 640 px up keep the current text buttons. Links stay `<a>` with the same hrefs; targets >= 44 px.
2. Table on phone. Today the column headers do not wrap ("Approved bookings" runs off), so at 390 px only the sumber column and part of one number column are visible and at 320 px no figure is visible without scrolling. Let headers wrap (`white-space: normal`, balanced, e.g. `text-wrap: balance`), cap the numeric columns at a sensible width on phone (about 7–9ch each) and the sticky sumber column at about 9–10rem (names wrap), use the small type step for the table body on phone, and reduce cell padding on phone using spacing tokens. Target: at 390 px all five columns fit without horizontal scroll; at 320 px at least the sumber column and the first two figures are visible and the rest scrolls inside the existing scroll box (the page itself never overflows). The sticky sumber column must keep an opaque background (token) so scrolled figures do not show through. The utilisation bar under the percent keeps working at the narrower width.

Tokens only (no raw hex), no `backdrop-filter`, no `filter: blur`. Do not touch any other file except, if needed, a new message key (both `mesej/{ms,en}.json`, identical keys).

When done run `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs` and report what you changed. One allow-listed command per call (no `;`, `&&` or pipes).
```

```text
Task P8-3 (Rangka): one measured fix to the phone table of the Tempah usage report (`apps/tempah/src/app/[locale]/o/[slug]/laporan/laporan.module.css`, the rules below 640 px only; nothing else). WebKit iPhone 13 measured by the orchestrator after P8-2: the scroll box is 356 px wide and the table 386 px, so the last column (Utilisation / Penggunaan — the main figure) is clipped by 30 px; the target from P8-2 was that all five columns fit at 390 px. At 320 px the result is fine and must stay that way (sumber + first two figures visible, rest scrolls inside the box, page never overflows).

Fix: below 640 px make the table fit 356 px. Suggested: sticky sumber column width 6.5rem (min 6rem, names wrap, `overflow-wrap: anywhere` as a last resort), numeric columns no min-width beyond their content with headers allowed to break between words (they already wrap), the utilisation column at least wide enough for "100.0%" in the small type step, cell horizontal padding at the smallest spacing token. Keep tokens only, tabular figures, right alignment, the opaque background of the sticky column, and the utilisation bar. Do not change the >= 640 px rules.

When done run `pnpm -s lint` and report what you changed (selectors and values). One allow-listed command per call.
```

```text
Task P8-4 (Rangka): last fit fix for the phone table of the Tempah usage report (`apps/tempah/src/app/[locale]/o/[slug]/laporan/laporan.module.css`, the `@media (max-width: 639px)` block only). Measured by the orchestrator in WebKit iPhone 13 after P8-3: scroll box 356 px, table 376 px (20 px over). The widths are now set by the longest single header word at 13 px bold ("diluluskan" ≈ 63 px, "ditempah" ≈ 58 px, "Penggunaan"/"Utilisation" ≈ 70 px) plus the sticky sumber column (6.5rem + padding ≈ 112 px).

Fix in that block only:
- sticky sumber column (`.jadual th:first-child`): width / max-width 5.5rem, min-width 5rem, keep `overflow-wrap: anywhere`, keep its left padding and opaque background;
- header cells (`.jadual thead th`): `hyphens: auto` (the page `<html lang>` is set per locale, so WebKit hyphenates long words) and `font-weight: 600` instead of 700 on phone only;
- the utilisation column keeps room for "100.0%" (`min-width: 6ch` stays).
Do not change the >= 640 px rules, the markup, or any other file.

When done run `pnpm -s lint` and report the selectors and values you changed. One allow-listed command per call.
```

```text
Task P8-5 (Rangka): one value in `apps/tempah/src/app/[locale]/o/[slug]/laporan/laporan.module.css`, phone block (`@media (max-width: 639px)`) only. Measured by the orchestrator in WebKit iPhone 13 after P8-4: scroll box 356 px, table 360 px — every figure is visible but the last cell's right padding (4 px) is clipped, so "Penggunaan" touches the box edge. In `.jadual th:first-child` of that block set width and max-width to 5rem and min-width to 4.75rem (names already wrap with `overflow-wrap: anywhere`). Change nothing else. Run `pnpm -s lint` and report.
```

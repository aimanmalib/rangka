# P5-4 — Home page polish: the skeleton block becomes the dark foundation, one settings item, `--fon-kod` token

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep --model claude-sonnet-4.5` (model `claude-sonnet-4.5`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T09:58:58Z → 2026-11-17T10:01:08Z (the `stop` hook finished at 10:03:52Z)
- **Credits:** **1.71** (`/usage` kiroween-26: 69.67 → 71.38 of 4000, read before and after this one session).
- **Kiro features used:** custom agent `rangka`, agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Why:** Claude Code's review of the P5-3 captures: the skeleton block looked like every other white panel, "Settings without code" and
  the new "One screen for the organisation" said the same thing, the monospace font stack was inline, and the BM "Kod gam" read oddly.
- **Files written by Kiro:** `packages/ui/tokens.css` (`--fon-kod`), `apps/laman/src/app/[locale]/rangka.module.css`, `_laman/Rajah.tsx`,
  `_laman/ApaDapat.tsx`, `apps/laman/mesej/ms.json`, `en.json`.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- `apps/laman/mesej/ms.json [kait] i18n: problems` (the BM key was removed before the EN one), then `en.json [kait] i18n: OK`.
- `stop` (10:03:52Z): `i18n: OK` / `typecheck: OK`.

## Edited by Claude Code (orchestrator)
None in code. Claude Code wrote the prompt, this log and the credit row.

## Checks run by Claude Code (orchestrator)
`biome check .` clean, `semak-i18n` 4 pairs and 0 problems. WebKit (iPhone 13, 320 px, 1440 px; BM + EN): `scrollWidth == clientWidth` on
every capture (`P5-laman-*.png`). The skeleton block is dark green with yellow package names, in two columns at 1440 px. "What every app
gets" has three items in three columns.

## Prompt

```text
Task P5-4 (Rangka): polish the new home page of `apps/laman` after review. Do not run shell commands; the agent hooks run the checks. Follow docs/REKA.md; tokens from packages/ui/tokens.css only (no raw hex, no backdrop-filter, no filter: blur, no gradients, no shadows on panels, no ALL CAPS).

Files: `apps/laman/src/app/[locale]/_laman/Rajah.tsx`, `_laman/ApaDapat.tsx`, `apps/laman/src/app/[locale]/rangka.module.css`, `packages/ui/tokens.css`, `apps/laman/mesej/ms.json`, `apps/laman/mesej/en.json`.

1. The diagram's skeleton block must read as the foundation the two apps stand on — the one bold moment of the page. Give the skeleton panel (the block with "Rangka yang dikongsi" and the package list) its own class: background `var(--papan)`, no border, radius `var(--jejari-panel)`, heading and description text `var(--kapur)`, package names `var(--pensel)`. Keep the two app panels white (`var(--kertas)`, 1px `var(--garis)` border). On >= 768 px lay the packages out in two columns inside the dark block (name above its sentence in each cell) so the block is wide and low, not a long list. Focus/contrast: kapur and pensel on papan are both above 4.5:1; keep it so.
2. Add a token `--fon-kod: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;` to `packages/ui/tokens.css` (with a one-line BM/EN comment like the others) and use `var(--fon-kod)` in rangka.module.css instead of the inline font stack. Use 13px (REKA.md type scale) instead of 14px for `.token`/`.kod`.
3. Remove the duplicate "One screen for the organisation" item: delete the `organisasi` entry from ApaDapat.tsx and the keys `laman.asas.organisasi` from BOTH message files. Instead rewrite `laman.asas.tetapan.teks` so it names the settings an admin changes on one screen (name, logo, colour, time zone, opening hours, page titles) and says every change is kept in the audit log — BM: "Pentadbir menukar nama, logo, warna, zon masa, waktu operasi dan tajuk halaman pada satu skrin. Setiap perubahan direkod dalam log audit." EN: "An admin changes the name, logo, colour, time zone, opening hours and page titles on one screen. Every change is kept in the audit log." The section then has three items: lay them out as three columns on >= 1024 px, one column on phones.
4. BM wording: `laman.rajah.pakej.aplikasi` in ms.json should read "Kod penyambung yang diimport setiap aplikasi: konfigurasi, pengepala, manifes dan laluan bahasa." (replace "Kod gam").

List every file you changed.
```

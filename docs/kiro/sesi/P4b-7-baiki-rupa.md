# P4b-7 — Visual fixes from the WebKit screenshots

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep --model claude-haiku-4.5` (model `claude-haiku-4.5`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T07:32:16Z → 2026-11-17T07:34:45Z
- **Credits:** **1.52** (`/usage` kiroween-26: 47.37 → 48.89 of 4000).
- **Kiro features used:** custom agent `rangka` (prompt, steering + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Files written by Kiro:** `packages/ui/src/komponen/{Jadual.tsx,Jadual.test.tsx,jadual.module.css}` (`tidakBalut` column flag),
  `apps/laman/src/app/[locale]/komponen/page.tsx`, `apps/laman/src/app/[locale]/{page.tsx,laman.module.css}` (`.butangKedua`),
  `apps/laman/src/app/[locale]/o/[slug]/page.tsx`, `apps/laman/mesej/{ms,en}.json` (`papan.aplikasiKosongTajuk`)

The orchestrator found these in WebKit iPhone 13 and 320 px screenshots. Times in the table broke over three lines. Two filled buttons
on the home page competed with each other. The dashboard's empty state used a whole sentence as its heading.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- Mid-edit, the i18n hook caught a key that was in one language only:
  `selepas-tulis apps/laman/mesej/ms.json [kait] i18n: problems — [apps/laman/mesej] kunci "papan.aplikasiKosongTajuk" — tiada dalam en.json`.
  Four seconds later `en.json` was written: `i18n: OK`.
- `vitest packages/ui: OK` ×6.
- `stop` (07:34:44Z): `typecheck: problems — packages/ui typecheck: src/komponen/Jadual.tsx(35,5): error TS2322: Type 'string | undefined' is not assignable to type 'string'.`
  A real type error (CSS-module lookups are `string | undefined`). Fixed in P4b-9.

## Prompt

```text
Task P4b-7 (Rangka, visual fixes found in WebKit iPhone 13 / 320 px screenshots). Do not run commands yourself; the agent hooks run the checks. Same rules as always (BM + EN message files with the same keys, tokens only, REKA bans, files < 300 lines).

1. Table cells wrap times into three lines ("08:00 / – / 09:00") and dates into two ("Nov / 18") on the /[locale]/komponen page. In packages/ui/src/komponen/Jadual.tsx add an optional column flag `tidakBalut?: boolean` (white-space: nowrap on that column's th and td, via a class in jadual.module.css); `nombor` columns are also nowrap. Add a test in Jadual.test.tsx that a tidakBalut column's cells carry a marker attribute (e.g. `data-tidak-balut="ya"`, like the existing `data-nombor`) and other columns do not. On the komponen page, mark the date and time columns `tidakBalut: true` (the table already scrolls inside its own region, so this cannot overflow the page).
2. Home page ([locale]/page.tsx + laman.module.css): "See the skeleton components" uses the same filled `.butangUtama` as "Sign in", so the two compete. Give it a new secondary class `.butangKedua` (same size, radius and 44 px min height as .butangUtama, but --kertas background, 1 px --garis border, --dakwat text; hover: border --papan; same focus ring as .butangUtama). Sign in stays primary.
3. Organisation dashboard "Apps" panel (o/[slug]/page.tsx): the empty state uses the whole sentence as its heading, which reads too loud at 320 px. Use `<KeadaanKosong tajuk={t("papan.aplikasiKosongTajuk")} teks={t("papan.aplikasiKosong")} ikon="rumah" />` with a new key papan.aplikasiKosongTajuk in BOTH message files: ms "Belum ada aplikasi", en "No apps yet".
At the end, list the files you changed and the keys you added.
```

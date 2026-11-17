# P4b-6 — Public showcase of the skeleton components at /[locale]/komponen

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T07:17:43Z → 2026-11-17T07:22:11Z
- **Credits:** **7.36** (`/usage` kiroween-26: 40.01 → 47.37 of 4000).
- **Kiro features used:** custom agent `rangka` (prompt, steering + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Files written by Kiro:** `apps/laman/src/app/[locale]/komponen/{page.tsx,Bahagian.tsx,komponen.module.css}`, `apps/laman/src/lib/{tarikh,tarikh.test,komponenMesej.test}.ts`,
  `apps/laman/mesej/{ms,en}.json` (namespace `komponen`), `apps/laman/src/app/[locale]/{page.tsx,laman.module.css}` (link from the home page)

Why: each `@rangka/ui` component is shown live on one public page, with invented booking data. Judges see what every app gets.
The page also let the orchestrator check every component at 320 / 390 / 1440 px in WebKit.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- 12 `postToolUse`: both message files `i18n: OK`, 10 `no check applies`. `stop` (07:23:22Z): `i18n: OK` / `typecheck: OK`.

## Kiro's own report (kept, shortened)
- "today" on the calendar is the date in the default org time zone from `packages/teras` (`tetapanLalai.zonMasa`). This needed a small
  helper, `src/lib/tarikh.ts`, with a test. The page is `force-dynamic` so that date is not frozen at build time.
- The shell paragraph says the account menu and navigation appear after sign-in, because this public page shows no user.
- The `KeadaanRalat` demo has `role="alert"`, so a screen reader announces it on load.

## Prompt

```text
Task P4b-6 (Rangka, apps/laman): a public showcase page of the shared skeleton components at /[locale]/komponen, so judges and builders see what every app built on Rangka gets for free, and so each component is visible at 320 / 390 / 1440 px. Do not run commands yourself; the agent hooks run the checks.

Rules as always: every visible string in BOTH apps/laman/mesej/ms.json and en.json (same keys, new namespace `komponen`); no colours/sizes in the page except via tokens; docs/REKA.md bans; no horizontal overflow at 320 px; files < 300 lines; demo data invented and obviously fictional (rooms like "Bilik Sains 2", times, counts — no real people, no real schools).

1. apps/laman/src/app/[locale]/komponen/page.tsx (server component; `setRequestLocale`; `generateMetadata` title from messages) + komponen.module.css. Layout: the same page padding/max width as the home page ([locale]/page.tsx + laman.module.css — reuse its top bar pattern: BarRangkaLaman without a user), a GarisUkur label "rangka · komponen" / "rangka · components", h1 + one-sentence intro, then one section per component, each with an h2 and the live component:
   - Butang: the three `jenis` side by side (wrapping), plus one `sedang` button with labelSedang.
   - Medan + Input + Pilih: a small non-submitting example form (no action) — one text field with a hint, one time field showing an error (ralat), one select with three invented options, one required field with tandaWajib.
   - Jadual: an invented booking table (columns: room, date, time, seats with `nombor: true`), 4 rows, and below it a second Jadual with empty rows showing its KeadaanKosong.
   - KalendarBulan: the current month in the request's locale (`hariMula` 1, `hariIni` = today in the default org time zone from packages/teras tetapan defaults if one exists, otherwise Asia/Kuala_Lumpur via Intl — no hard-coded date), `pilihan` = today, no links.
   - KeadaanKosong (with a Butang kedua as tindakan), KeadaanRalat (with teks), Memuat (baris 3).
   - Shell parts: a short paragraph saying the top bar, language switch, account menu and navigation on this page come from the same package (no new screenshot of the menu needed).
   Each section's h2 is followed by a small code-style caption of the import path, e.g. `@rangka/ui/komponen · Jadual` (this caption is not translated text, it is a module path — still put the "from" word, if any, in messages).
2. A link to the page from the home page ([locale]/page.tsx): a plain text link "See the skeleton components" / "Lihat komponen rangka" near the existing intro links (reuse their class).
3. A test apps/laman/src/lib/komponenMesej.test.ts that loads both message files and asserts every key under `komponen` exists in both with non-empty strings (shape only, not wording).
At the end, list every file you created or changed and every message key you added.
```

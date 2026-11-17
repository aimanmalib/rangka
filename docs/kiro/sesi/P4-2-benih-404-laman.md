# P4-2 — Invented seed names, branded bilingual 404, home page layout, time-error wrap

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`)
- **Start / end (UTC):** 2026-11-17T04:31:23Z → 2026-11-17T04:33:53Z
- **Credits:** **3.25** (`/usage` kiroween-26: 3.48 → 6.73 of 4000, read before and after this one session).
- **Kiro features used:** custom agent `rangka` (first session on it: its prompt, steering and `docs/REKA.md` resources), steering, file tools.
- **Hooks — honest status:** the agent's hooks were configured, but this session left no proof that they ran. Kiro said that no `[kait]`
  output appeared in its tool results, and V2 does not feed `postToolUse` output back into context. After this session the orchestrator
  added an optional `KAIT_LOG` file to `scripts/kait/kait.mjs`. From P4-3 on, every session sets it, so the log can quote what each hook printed.
- **Files written by Kiro:** `packages/teras/benih.json`, `packages/teras/src/benih/benihNama.test.ts`, `apps/laman/src/app/[locale]/[...lain]/page.tsx`,
  `apps/laman/src/app/[locale]/not-found.tsx`, `apps/laman/src/app/[locale]/tiada.module.css`, `apps/laman/src/app/not-found.tsx`,
  `apps/laman/src/app/tiadaAkar.module.css`, `apps/laman/src/app/[locale]/page.tsx`, `apps/laman/src/app/[locale]/laman.module.css`,
  `apps/laman/src/app/[locale]/o/[slug]/tetapan/tetapan.module.css`, `apps/laman/mesej/{ms,en}.json`.

## Checks run by Claude Code (orchestrator)
- `pnpm -s typecheck` clean. `vitest run`: 19 files and 151 tests passed. `semak-i18n`: 2 pairs, 0 problems. `git grep` for the celebrity name the judge found is empty.
- WebKit (iPhone 13, 320 px, 1440 px) against `next dev` with a seeded scratch DB: `/en`, `/ms`, `/ms/tiada-laman` (404, Malay),
  `/en/no-such/page` (404, English), `/xyz-tiada` (404 outside a locale, both languages), and the settings form with Monday 17:00 → 08:00.
  No page overflows horizontally (`scrollWidth == clientWidth`). The time error now sits under both inputs as one paragraph.

## Edited by Claude Code (orchestrator)
- `scripts/kait/kait.mjs`: optional `KAIT_LOG` env var appends every hook line (and "no check applies" for writes outside the
  watched paths) to a file, so session logs can prove that the hooks ran.

## Kiro's own report (kept, shortened)
No old test asserted the old names; the new test checks their shape (role + organisation, unique per organisation). The 404 page outside a
locale takes its text from the message files and links to `/ms` and `/en`, using the language names as link text.

## Prompt

```text
Task P4-2 (Rangka, apps/laman + packages/teras). Fix four defects a judge measured. Do not run commands yourself; the agent hooks run the checks — read any "[kait]" output and fix what it reports. Every user-facing string goes into BOTH apps/laman/mesej/ms.json and apps/laman/mesej/en.json (same keys); colours/spacing only via tokens in packages/ui/tokens.css; docs/REKA.md rules apply (no backdrop-filter / filter: blur, no ALL CAPS labels, no emoji icons, touch targets ≥ 44 px, no horizontal overflow at 320 px). Keep files < 300 lines.

1. Seed data must contain no names of real people (judge found a celebrity's name in packages/teras/benih.json) [name removed from this log copy of the prompt; the prompt sent to Kiro quoted it]. Replace EVERY person name in packages/teras/benih.json with an obviously invented placeholder built from role + organisation, e.g. "Pentadbir Cempaka", "Staf Cempaka", "Pengguna Cempaka", "Pentadbir Seri Jati", "Staf Seri Jati", "Pengguna Seri Jati". Keep e-mails, slugs, roles, settings and "Demo Juri" unchanged. If any test asserts the old names, change it to assert the shape instead.

2. Branded, bilingual 404. Today an unknown path such as /ms/tiada-laman shows the default English Next.js 404.
   - Add `apps/laman/src/app/[locale]/[...lain]/page.tsx` that only calls `notFound()` so every unknown path under a locale reaches the locale's not-found.
   - Add `apps/laman/src/app/[locale]/not-found.tsx`: a calm page in the skeleton look — dark `--papan` top bar with the product name "Rangka" (text from messages), then a centred column (max 560 px, page side padding `--ruang-3`, `--ruang-4` from 768 px): the GarisUkur component (`../GarisUkur`) with label from messages ("rangka · 404"), heading (e.g. ms "Halaman tiada di sini" / en "This page isn't here"), one sentence explaining, and two links: home (`/`) and sign in (`/masuk`), using the `Link` from `@/i18n/navigation`. Messages under a new namespace `tiada`. It must render in the right language (use getTranslations / useTranslations).
   - Add `apps/laman/src/app/not-found.tsx` for paths outside a locale (rare): minimal English + Malay text in ONE page with a link to `/en` and `/ms`; it needs its own `<html><body>` because the root layout lives under [locale]. Text for this one page may come from `@rangka/teras/mesej/{en,ms}.json` or apps/laman/mesej imports, not literals in the component.

3. Home page with real layout. `apps/laman/src/app/[locale]/page.tsx` today is bare text stuck to the left edge. Rebuild it (still a server component, `setRequestLocale`, texts from messages under `laman`):
   - top bar: dark `--papan`, full width, height 56 px, product name left, language toggle + "Sign in" link right (reuse `apps/laman/src/app/[locale]/o/[slug]/TogolBahasa.tsx`; touch targets 44 px).
   - main column: max-width 960 px, margin auto, side padding `--ruang-3` (phone) / `--ruang-6` (≥ 768 px). Hero: GarisUkur label "rangka · laman", h1 (Bricolage via --fon-tajuk, 39 px desktop / 31 px phone), one intro paragraph (≤ 72ch), primary button-styled link to sign in (`--papan` background, `--kapur` text, radius --jejari-kecil, min-height 44 px).
   - a section "What the skeleton gives every app" with a 3-item list (sign-in and roles; settings a manager changes without code, with an audit trail; Malay + English on every screen) — each item a short heading + one sentence; plain bordered panels (1 px --garis, radius --jejari-panel, --kertas background), stacked on phone, 3 columns ≥ 900 px. No shadows, no numbers 01/02/03.
   - CSS in a new `apps/laman/src/app/[locale]/laman.module.css`.

4. The settings form time error wraps one word per line on iPhone: in apps/laman/src/app/[locale]/o/[slug]/tetapan/MedanWaktu.tsx the error `<span className={styles.inputRalat}>` sits inside `.masaHari`, a 3-column grid, so it lands in the first narrow column. Make the error span the full row (`grid-column: 1 / -1` on `.masaHari .inputRalat` in tetapan.module.css, or move the span after the grid) so it reads as one line/paragraph at 320 px.

At the end, list every file you changed and every message key you added.
```

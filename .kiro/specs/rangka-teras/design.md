# Design — rangka-teras

## Layout
```
package.json            root scripts: lint, typecheck, test, semak-i18n, seed, rangka
pnpm-workspace.yaml     packages/*, apps/*
tsconfig.base.json      strict, noUncheckedIndexedAccess, moduleResolution bundler
biome.json              lint + format (one config for the workspace)
vitest.workspace.ts     every package with tests
scripts/gerbang-ujian.sh   local + Depot CI gate (R1)
scripts/semak-i18n.mjs     BM/EN key parity (R2), no dependencies, Node ≥ 22
packages/teras/         skeleton core: i18n config, settings schema + defaults, roles, tenancy, db (Drizzle, P3), audit (P3)
  mesej/{ms,en}.json    skeleton messages
  src/i18n.ts           locales, default locale, isLocale()
  src/tetapan/          settings schema (zod) + defaults loaded from config (P3)
packages/ui/            tokens.css (from docs/REKA.md), components (P4)
apps/laman/             Next.js App Router site for the skeleton: /[locale]/ pages, next-intl, mesej/{ms,en}.json
apps/tempah, apps/hadir created by the generator in P6/P9 (decision D5)
```

## Key decisions
- **Locale routing:** next-intl with `localePrefix: 'always'` → `/ms/...`, `/en/...`; `/` redirects to `/ms`. The locale list and default
  live in `packages/teras/src/i18n.ts` (single source); apps import it.
- **Messages:** each package/app owns `mesej/ms.json` + `mesej/en.json`. App messages are merged over skeleton messages at request time.
  `semak-i18n` walks the repo (skipping `node_modules`, `.next`, `dist`) for every folder holding both files and compares flattened keys.
- **Settings (P3):** zod schema in `packages/teras`; defaults in `packages/teras/tetapan.lalai.json` (owner-editable file); DB row per
  organisation overrides defaults; admin screen edits the row. Code never hard-codes names, hours, limits or text.
- **DB (P3):** SQLite file under `state/` (volume in production), Drizzle migrations committed; tests use in-memory SQLite.
- **Auth (P3):** better-auth with Drizzle adapter; role membership table `ahli(organisasi_id, pengguna_id, peranan)`.
- **Styling (P4):** Tailwind v4 reading CSS variables from `packages/ui/tokens.css`; org colour overrides `--papan` per tenant.
- **Testing:** vitest unit tests next to sources (`*.test.ts`); Playwright WebKit iPhone 13 in `e2e/` from P4. Tests assert shapes and
  behaviour, not owner-editable values.

## Error handling
- Validation errors return translated keys (`ralat.*`), never raw strings.
- Unknown locale → 404 from next-intl; unknown org slug → translated not-found page.

## Rollback
- Each task is one commit; revert the commit. Stack swaps are recorded as new decisions in `docs/02-DECISIONS.md`.

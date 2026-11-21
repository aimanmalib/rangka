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

## X-ray (R10)
Data flow, all inputs in the repo and no number typed by hand:
```
packages/aplikasi/src/xray/kawasan.json   hand-curated: regions { kunci, fail[], cari[], spec }      (input)
docs/kiro/sesi/*.md + docs/kiro/kredit.tsv ──► scripts/asal-usul.mjs ──► packages/aplikasi/src/xray/asal-usul.json
apps/{tempah,hadir}/src + import graph     ──► scripts/peratus-rangka.mjs ──► packages/aplikasi/src/xray/peratus.json
pnpm xray:jana runs both; `--semak` recomputes and compares with the committed file ("run pnpm xray:jana" when different)
```
- **Regions.** Only blocks that render visible UI on at least one Tempah or Hadir screen. `cari` tokens are file basenames (whole words, case-sensitive)
  looked for in the part of each session log before its `## Prompt` heading, because a prompt names files Kiro did not write.
  A region's first session is the earliest match in chronological order (phase number, phase suffix letters, session number, file name);
  its credits come from the log, else from the `kredit.tsv` row whose `potongan` equals the session id, else `null`.
  No total is written: some logs state one figure shared by several sessions (P6-1 and P6-2 both say 9.61), so a sum would double-count. The UI shows only the first session's own credits.
- **Percentage.** Per app, start from every non-test `.ts`, `.tsx`, `.css` file under `apps/<app>/src`, follow static import specifiers
  (relative, `@/`, `@rangka/<pkg>[/sub]` through the package `exports`), count non-blank lines of each reached file.
  Skeleton = reached files under `packages/`, app = under `apps/<app>/`. `peratusRangka = round(100 × skeletonLines / (skeletonLines + appLines))`.
  An import that cannot be resolved stops the script, so a miss is never silent.
- **Shared helper.** `scripts/xray-bersama.mjs` holds the sorted-key JSON writer and the `--semak` logic used by both scripts (no copy).
  The two generated JSON files are excluded from the Biome formatter in `biome.json` because they are machine output.
- **Correctness properties** (tests in the `scripts` vitest project):
  - **X1** `peratusRangka` equals `round(100 × rangka.baris / (rangka.baris + aplikasi.baris))`, and both line counts are recomputable from the tree by walking the imports again.
  - **X2** Every file named by a region exists, and every region resolves to at least one session log (otherwise the script fails with a message naming the region).
  - **X3** Regenerating the JSON gives byte-identical output (sorted keys, no timestamps), and the committed files equal a fresh run.
- Not in this data task: the overlay components, the key `X`, the toggle and the messages. They are task 14 (P12b-2).

# P2-2 — semak-i18n + gerbang-ujian (tugasan 2 spec rangka-teras)

- Alat: `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write` (model `auto`, akaun pemilik, pelan KIRO FREE)
- Mula: 2026-11-01T06:05:33Z · Tamat: 2026-11-01T06:07:01Z
- Kredit (`/usage` sebelum/selepas): 2.14 (19.98 → 22.12)
- Fail disentuh (Kiro): scripts/semak-i18n.mjs, scripts/semak-i18n.test.mjs, scripts/gerbang-ujian.sh, vitest.config.ts,
  apps/laman/src/app/[locale]/layout.tsx (generateMetadata → `laman.tajukMeta`)

## Pembaikan kecil pembina (Claude) selepas semakan
- `biome check --write` (susun import + format); buang pembantu ujian `tulisFail` yang tidak dipakai (amaran Biome); `chmod +x` gerbang.

## Bukti
- `bash scripts/gerbang-ujian.sh` → LULUS (lint, typecheck, 20 ujian vitest, semak-i18n 2 pasangan 0 masalah, e2e dilangkau — tiada `e2e/`).
- Sabotaj: buang `laman.tajukMeta` dari `apps/laman/mesej/en.json` → `semak-i18n` keluar 1 (`tiada dalam en.json`); dipulihkan.

## Prompt

```text
Implement task 2 of .kiro/specs/rangka-teras/tasks.md (requirements R1 and R2 in requirements.md). Do not run commands; only write the files listed. Keep files small.

1. scripts/semak-i18n.mjs — Node >= 22, ESM, no dependencies. Export `semak(akar)` that walks `akar` recursively (skip node_modules, .next, dist, .git, coverage, test-results, playwright-report), finds every folder holding BOTH ms.json and en.json, flattens nested keys with dots, and returns a list of problems: { fail, kunci, jenis } where jenis is "tiada-dalam-en", "tiada-dalam-ms" or "kosong" (empty string / whitespace value). Invalid JSON is a problem too (jenis "json-rosak"). When run directly (compare import.meta.url with pathToFileURL(process.argv[1])): optional argument = root folder (default: repo root = parent of the scripts folder); print one line per problem plus a summary ("semak-i18n: N pasangan, 0 masalah"); exit 1 if any problem or if zero pairs were found, else 0. Messages printed in Malay.
2. scripts/semak-i18n.test.mjs — vitest tests using fixture folders created in a temp dir (node:fs mkdtempSync + os.tmpdir()), covering: matching pair passes; key missing in en; key missing in ms; nested key; empty value; broken JSON; node_modules is skipped. Do not depend on the real repo message files.
3. vitest.config.ts at the root: keep the existing projects and add a project for scripts: { test: { name: "scripts", include: ["scripts/**/*.test.mjs"] } } (vitest 4 inline project syntax).
4. scripts/gerbang-ujian.sh — bash, set -euo pipefail, cd to repo root. Fails with a clear Malay message if node major version < 22. Steps, each printed as "== <langkah>": pnpm install --frozen-lockfile; pnpm lint; pnpm typecheck; pnpm test; pnpm semak-i18n; then ONLY if the e2e/ folder exists: pnpm exec playwright install webkit (skip install when env GERBANG_TANPA_PASANG=1) and pnpm exec playwright test --project=webkit-iphone13. Ends with "gerbang-ujian LULUS".
5. apps/laman/src/app/[locale]/layout.tsx — add generateMetadata that returns { title: t("laman.tajukMeta") } using getTranslations({ locale }) (the key already exists in apps/laman/mesej). Keep the rest of the file unchanged.
Do not touch any other file.
```

## Ringkasan output Kiro (akhir sesi, verbatim)

> [tool] status: Completed
> All five files are correct. Here's a summary of what was written:
> **`scripts/semak-i18n.mjs`** (234 lines)
> - Exports `semak(akar)` returning `{ masalah, bilPasangan }`. Walks the tree recursively skipping all required folders. Finds paired `ms.json`/`en.json`, flattens nested keys with dots, reports `tiada-dalam-en`, `tiada-dalam-ms`, `kosong`, and `json-rosak` problems. CLI entry compares `import.meta.url` with `pathToFileURL(process.argv[1])`, accepts an optional root arg (defaults to repo root via `..` from the scripts folder), prints Malay messages, exits 1 on any problem or zero pairs.
> **`scripts/semak-i18n.test.mjs`** (127 lines)
> - 7 vitest tests using `mkdtempSync`/`os.tmpdir()` fixtures, cleaned up in `afterEach`. Covers: matching pair passes, key missing in en, key missing in ms, nested key flattening, empty value, broken JSON, node\_modules skipped.
> **`vitest.config.ts`**
> - Added inline project `{ test: { name: "scripts", include: ["scripts/**/*.test.mjs"] } }` alongside the existing `"packages/*"` glob.
> **`scripts/gerbang-ujian.sh`** (86 lines)
> - `set -euo pipefail`, node major version check (`< 22` → Malay error + exit 1), `cd` to repo root via `BASH_SOURCE[0]`. Five steps each printed as `== <langkah>`: install, lint, typecheck, test, semak-i18n. Conditional e2e block (only when `e2e/` exists), respects `GERBANG_TANPA_PASANG=1` to skip `playwright install`. Ends with `gerbang-ujian LULUS`.
> **`apps/laman/src/app/[locale]/layout.tsx`**
> - Added `getTranslations` to the `next-intl/server` import and a new `generateMetadata` export that awaits `getTranslations({ locale })` and returns `{ title: t("laman.tajukMeta") }`. Rest of the file unchanged.

# P2-1 — perancah ruang kerja (tugasan 1 spec rangka-teras)

- Alat: `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write` (model `auto`, akaun pemilik, pelan KIRO FREE)
- Mula: 2026-11-01T06:00:31Z · Tamat: 2026-11-01T06:02:48Z
- Kredit (`/usage` sebelum/selepas): 3.53 (16.45 → 19.98)
- Fail disentuh (Kiro): package.json, pnpm-workspace.yaml, tsconfig.base.json, biome.json, vitest.config.ts, .nvmrc,
  packages/teras/**, packages/ui/**, apps/laman/**

## Pembaikan kecil pembina (Claude) selepas semakan
- `next` 16.0.10 → 16.4.3, `react`/`react-dom` 19.2.0 → 19.2.3 (versi tampalan semasa; prompt menyebut versi lama).
- `biome.json`: `biome migrate --write` (kunci `organizeImports` lama ditolak Biome 2.6) + `biome check --write` (format).
- `pnpm-workspace.yaml`: `allowBuilds` (pnpm 12 menolak pasang bila skrip binaan tidak diputuskan; esbuild + sharp dibenarkan).
- Import `./i18n.js` → `./i18n`: Turbopack tidak memetakan `.js` → `.ts` dalam pakej yang ditranspil (`Module not found`).

## Bukti
- `pnpm lint` · `pnpm typecheck` · `pnpm test` (12 ujian) hijau; `next dev`: `/` 307 → `/ms`, `/ms` `<html lang="ms">` + pautan `/en`, `/en` `lang="en"`.

## Prompt

```text
Implement task 1 ("Workspace scaffold") of .kiro/specs/rangka-teras/tasks.md. Read .kiro/specs/rangka-teras/design.md and docs/REKA.md (Token table) first. Do not run commands; only write files. Keep every file small. Use exactly these versions:
next 16.0.10, react 19.2.0, react-dom 19.2.0, next-intl 4.14.9, typescript 5.9.3, vitest 4.0.5, @biomejs/biome 2.6.4, @types/node 22.18.0, @types/react 19.2.2, @types/react-dom 19.2.2.

Files to create:
1. package.json (root): name "rangka", private, "packageManager": "pnpm@12.9.1", engines node >=22, devDependencies typescript, vitest, @biomejs/biome, @types/node. Scripts: "lint": "biome check .", "typecheck": "pnpm -r --if-present typecheck", "test": "vitest run", "semak-i18n": "node scripts/semak-i18n.mjs".
2. pnpm-workspace.yaml (packages/*, apps/*), tsconfig.base.json (strict, noUncheckedIndexedAccess, target ES2022, module ESNext, moduleResolution Bundler, jsx preserve, skipLibCheck, isolatedModules, resolveJsonModule), .nvmrc ("22"), biome.json (recommended rules, 2-space indent, lineWidth 120, ignore node_modules/.next/dist/coverage and konsep/ via files.includes negation patterns valid for Biome 2.x), vitest.config.ts using test.projects ["packages/*"].
3. packages/teras: package.json (name "@rangka/teras", private, type module, exports "." -> "./src/index.ts" and "./mesej/*" -> "./mesej/*", script typecheck "tsc --noEmit"), tsconfig.json extending ../../tsconfig.base.json, src/i18n.ts (export const lokaliti = ["ms","en"] as const; type Lokaliti; lokalitiLalai = "ms"; function isLokaliti(v: unknown): v is Lokaliti), src/index.ts re-export, src/i18n.test.ts (vitest: default is in list, isLokaliti accepts ms/en, rejects "fr", "", undefined), mesej/ms.json and mesej/en.json with identical nested keys: rangka.nama, rangka.slogan, bahasa.ms, bahasa.en, bahasa.tukar, tindakan.simpan, tindakan.batal, tindakan.kembali.
4. packages/ui: package.json (name "@rangka/ui", private, type module, exports "." -> "./src/index.ts" and "./tokens.css"), tsconfig.json, tokens.css with :root custom properties for every token in the REKA.md Token table (exact hex values, plus the type/space tokens if the table lists them), src/index.ts exporting `const namaToken` (readonly array of the CSS variable names) and src/index.test.ts that reads tokens.css with node:fs (path via new URL("../tokens.css", import.meta.url)) and asserts every name in namaToken is declared there.
5. apps/laman: package.json (name "@rangka/laman", private, scripts dev "next dev -p 3100", build "next build", start "next start", typecheck "tsc --noEmit"; deps next, react, react-dom, next-intl, @rangka/teras "workspace:*", @rangka/ui "workspace:*"; devDeps @types/react, @types/react-dom), tsconfig.json (Next.js plugin, include next-env.d.ts and src), next.config.ts using createNextIntlPlugin("./src/i18n/request.ts") and transpilePackages ["@rangka/teras","@rangka/ui"], src/i18n/routing.ts (defineRouting with locales and defaultLocale imported from @rangka/teras, localePrefix "always"), src/i18n/request.ts (getRequestConfig: validate locale with hasLocale, merge messages from @rangka/teras/mesej/<locale>.json with ../../mesej/<locale>.json via dynamic import), src/proxy.ts (next-intl createMiddleware(routing); Next 16 uses proxy.ts instead of middleware.ts; export config matcher excluding api, _next, files with a dot), src/app/[locale]/layout.tsx (html lang = locale, imports @rangka/ui/tokens.css and ./global.css, NextIntlClientProvider, generateStaticParams, setRequestLocale, notFound for unknown locale), src/app/[locale]/page.tsx (heading = rangka.nama, paragraph = laman.pengenalan, a link to the other locale using next-intl Link from src/i18n/navigation.ts with label bahasa.tukar), src/i18n/navigation.ts (createNavigation(routing)), src/app/[locale]/global.css (minimal: body background var(--kapur), color var(--dakwat), system font stack fallback; no backdrop-filter, no filter), mesej/ms.json + mesej/en.json with identical keys laman.pengenalan and laman.tajukMeta (Malay first, natural English).
All UI text must come from the message files. Fictional/neutral content only. Do not touch any other file.
```

## Ringkasan output Kiro (akhir sesi, verbatim)

> Task 1 is fully scaffolded. Here's a summary of everything created:
> ---
> **Root (6 files)**
> - `package.json` — `rangka`, private, `pnpm@12.9.1`, Node ≥ 22, scripts lint/typecheck/test/semak-i18n, devDeps at exact pinned versions
> - `pnpm-workspace.yaml` — `packages/*`, `apps/*`
> - `tsconfig.base.json` — strict, noUncheckedIndexedAccess, ES2022, Bundler, preserve JSX
> - `.nvmrc` — `22`
> - `biome.json` — recommended rules, 2-space, lineWidth 120, ignores node_modules/.next/dist/coverage/konsep
> - `vitest.config.ts` — `test.projects: ["packages/*"]`
> **`packages/teras` (8 files)**
> - `src/i18n.ts` — `lokaliti`, `Lokaliti`, `lokalitiLalai = "ms"`, `isLokaliti()`
> - `src/index.ts` — re-exports from i18n
> - `src/i18n.test.ts` — 8 vitest cases (default in list, ms/en accepted, fr/""/undefined/null/number rejected)
> - `mesej/ms.json` + `mesej/en.json` — identical keys: `rangka.{nama,slogan}`, `bahasa.{ms,en,tukar}`, `tindakan.{simpan,batal,kembali}`
> - `package.json`, `tsconfig.json`, `vitest.config.ts`
> **`packages/ui` (6 files)**
> - `tokens.css` — all 8 colour tokens at exact REKA.md hex values, plus typography, spacing (8 px grid), border-radius, and the one floating shadow
> - `src/index.ts` — `namaToken` readonly array of all 20 CSS variable names
> - `src/index.test.ts` — reads `tokens.css` with `node:fs` via `new URL(...)`, asserts every name in `namaToken` is declared
> - `package.json`, `tsconfig.json`, `vitest.config.ts`
> **`apps/laman` (12 files)**
> - `next.config.ts` — `createNextIntlPlugin("./src/i18n/request.ts")`, `transpilePackages` for both packages
> - `src/proxy.ts` — `createMiddleware(routing)`, matcher excludes api/\_next/dotted files
> - `src/i18n/routing.ts` — `defineRouting` with locales/defaultLocale from `@rangka/teras`, `localePrefix: "always"`
> - `src/i18n/request.ts` — `getRequestConfig`, validates with `hasLocale`, merges teras + laman messages
> - `src/i18n/navigation.ts` — `createNavigation(routing)` exports
> - `src/app/[locale]/layout.tsx` — `html lang={locale}`, imports tokens.css + global.css, `NextIntlClientProvider`, `notFound` for unknown locale
> - `src/app/[locale]/page.tsx` — `getTranslations()` (server), heading = `rangka.nama`, paragraph = `laman.pengenalan`, locale-switch link
> - `src/app/[locale]/global.css` — `var(--kapur)` background, `var(--dakwat)` text, `--pensel` focus ring, no backdrop-filter/filter
> - `mesej/ms.json` + `mesej/en.json` — identical keys `laman.{pengenalan,tajukMeta}`

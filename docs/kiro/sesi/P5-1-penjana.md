# P5-1 — App generator `pnpm rangka baharu <nama>` and the shared app glue `@rangka/aplikasi`

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T09:08:04Z → 2026-11-17T09:14:45Z (the `stop` hook finished at 09:16:04Z)
- **Credits:** **8.60** (`/usage` kiroween-26: 52.33 → 60.93 of 4000, read before and after this one session).
- **Kiro features used:** custom agent `rangka` (prompt, steering + spec + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Spec:** `.kiro/specs/rangka-teras` R8 (generator), task 10.
- **Files written by Kiro:** `packages/aplikasi/` (package.json, tsconfig.json, vitest.config.ts, `src/konfig.ts`, `src/mesej.ts`,
  `src/next.ts`, `src/index.ts`, `src/konfig.test.ts`, `src/mesej.test.ts`); `packages/penjana/` (package.json, vitest.config.mjs,
  konfig.json, `mesej/ms.json`, `mesej/en.json`, `src/penjana.mjs`, `src/fail.mjs`, `bin/rangka.mjs`, `src/penjana.test.mjs`,
  `src/cli.test.mjs`) and the 21-file template `packages/penjana/templat/` (the new app `apps/<nama>`).

## Hooks — what they printed (quoted from `KAIT_LOG`)
- 164 lines. Three runs failed while `penjana.mjs` and `fail.mjs` were still half written
  (`packages/penjana/src/penjana.mjs [kait] vitest packages/penjana: problems`), then every later write was clean, ending with
  `penjana.test.mjs [kait] vitest packages/penjana: OK`. Template files print `no check applies` (they sit outside `src/`).
- `stop` (09:16:04Z): `i18n: OK` / `typecheck: OK`.

## Edited by Claude Code (orchestrator)
- Root `package.json`: added the script `"rangka": "node packages/penjana/bin/rangka.mjs"`. The agent may not write root files, and Kiro
  reported this as not done.
- `pnpm-lock.yaml` updated by `pnpm install` (two new workspace packages, no new third-party package).

## Checks run by Claude Code (orchestrator)
- `vitest --project @rangka/aplikasi --project @rangka/penjana`: 4 files, 29 tests passed. `pnpm -s typecheck` is clean,
  `biome check .` is clean, `semak-i18n` found 4 pairs and 0 problems, `pagar semak` passed (no duplicate code with `apps/laman`).
- Real run: `pnpm rangka baharu cuba` created 21 files in `apps/cuba` on port 3101; after `pnpm install`, `tsc --noEmit` in
  `apps/cuba` passed. `pnpm rangka baharu laman` and `pnpm rangka baharu Bad` exited 1 with the reserved / invalid name messages.
- `next dev` of `apps/cuba`: `/ms` 200 with the BM title, `/en` 200, an unknown path 404, `X-Robots-Tag: noindex`, manifest served.
  WebKit iPhone 13, 320 px and 1440 px: `scrollWidth == clientWidth` on every page (`P5-cuba-*.png`). `apps/cuba` was then deleted.

## Prompt

```text
Task P5-1 (Rangka): the app generator `pnpm rangka baharu <nama>` (spec rangka-teras R8, task 10). Do not run commands yourself; the agent hooks run the checks. Write original code (do not copy apps/laman files line for line: the repo has a duplicate-code gate that fails on any 10+ identical meaningful lines in two places, so a generated app must stay thin and lean on packages).

PART A — new runtime package `packages/aplikasi` (`@rangka/aplikasi`), the glue every generated app imports so app files stay tiny:
- `package.json`: name `@rangka/aplikasi`, private, "type": "module", exports "." -> "./src/index.ts" and "./next" -> "./src/next.ts", script "typecheck": "tsc --noEmit"; dependencies `@rangka/teras` "workspace:*", `next-intl` "4.14.9"; devDependencies `typescript` "5.9.3", `vitest` "4.1.12", `@types/node` "22.18.0", `next` "16.4.3", `react` "19.2.3". `tsconfig.json` extending ../../tsconfig.base.json (include src). `vitest.config.ts` like packages/ui/vitest.config.ts.
- `src/konfig.ts` (no next imports): a zod schema `skemaKonfigAplikasi` (zod is already a dependency of @rangka/teras — add `zod` with the same version as packages/teras/package.json to this package too) for an app's `konfig.json`: `{ nama: string (slug), lokaliti: { lalai: "ms"|"en" }, pengepala: { noindex: boolean, cacheHtml: string }, pwa: { nama, namaPendek, keterangan: { ms, en }, warnaTema: "#RRGGBB", warnaLatar: "#RRGGBB" }, tetapan: record<string, unknown> }` (`tetapan` = the app's own settings entry, empty object allowed). Export `type KonfigAplikasi`, `muatKonfig(mentah: unknown): KonfigAplikasi` (throws an Error naming the bad field), `pengepalaHttp(k)` returning Next `headers()` rules: for source "/:path*" add `X-Robots-Tag: noindex` when noindex, and `Cache-Control: <cacheHtml>` for HTML routes (source "/((?!_next/|ikon/).*)"), `manifestDari(k)` returning a plain manifest object (name, short_name, description from `keterangan[lokaliti.lalai]`, start_url "/", display "standalone", theme_color, background_color, icons: one "/ikon/aplikasi.svg" sizes "any" type "image/svg+xml").
- `src/mesej.ts`: `gabungMesej(teras: Record<string, unknown>, aplikasi: Record<string, unknown>)` = deep merge, app wins.
- `src/next.ts` (next-intl helpers, may import next-intl): `routingAplikasi(k: KonfigAplikasi)` = `defineRouting({ locales: lokaliti from @rangka/teras, defaultLocale: k.lokaliti.lalai, localePrefix: "always", localeDetection: true })`.
- `src/index.ts` re-exports konfig + mesej (NOT next.ts).
- Tests (vitest, `src/*.test.ts`): muatKonfig accepts a valid object and rejects a bad colour, a bad locale and a missing pwa with an error that names the field; pengepalaHttp with noindex true/false; manifestDari picks the description in the default locale; gabungMesej deep-merges nested keys and the app value wins.

PART B — new dev-tool package `packages/penjana` (`@rangka/penjana`), plain ESM JavaScript (.mjs with JSDoc, no build step, runs on Node 22):
- `package.json`: name `@rangka/penjana`, private, "type": "module", devDependencies `vitest` "4.1.12". `vitest.config.mjs` (environment node). `konfig.json`: `{ "namaTerpelihara": ["laman","ui","teras","aplikasi","penjana","mcp-rangka","api","admin","rangka"], "portMula": 3101, "corakNama": "^[a-z][a-z0-9-]{1,29}$", "templat": "templat" }` — the generator reads every limit from this file.
- `mesej/ms.json` + `mesej/en.json` (identical keys): every line the CLI prints (usage, invalid name, reserved name, already exists, created N files, next steps "pnpm install" then "pnpm --filter @rangka/<nama> dev" and the port). The CLI picks `ms` when env LANG starts with "ms", else `en`.
- `src/penjana.mjs` pure functions (no fs writes): `semakNama(nama, { corakNama, namaTerpelihara, sedia })` -> null or a message key (`ralat.nama`, `ralat.terpelihara`, `ralat.wujud`); `portSeterusnya(portSedia: number[], portMula)` -> the smallest free port >= portMula; `isiTemplat(teks, ganti)` replaces every `__NAMA__`, `__TAJUK_MS__`, `__TAJUK_EN__`, `__PORT__` token; `rancangFail(senaraiTemplat: {laluan, kandungan}[], ganti)` -> the same list with tokens replaced in both path and content, with paths sorted.
- `src/fail.mjs` (fs side): read the template folder recursively, read existing `apps/*/package.json` dev ports (`-p <port>` in scripts.dev), write the planned files under `apps/<nama>`; refuses when the folder exists.
- `bin/rangka.mjs`: `rangka baharu <nama> [--tajuk-ms "…"] [--tajuk-en "…"] [--kering]` (`--kering` = dry run: print the planned paths, write nothing). Default titles come from the name (first letter upper case). Exit code 1 with the translated message on a bad or reserved or existing name; exit 0 after printing next steps.
- The template folder `packages/penjana/templat/` holds REAL file types (`.ts`, `.tsx`, `.json`, `.css`, `.svg`) so lint and the code gate can see them; tokens appear only inside strings/JSON values. It is the new app `apps/__NAMA__`:
  `package.json` (name `@rangka/__NAMA__`, scripts dev `next dev -p __PORT__`, build, start, typecheck `tsc --noEmit`; dependencies: `@rangka/aplikasi`, `@rangka/teras`, `@rangka/ui` all "workspace:*", plus next, next-intl, react, react-dom at the same versions as apps/laman/package.json; devDependencies @types/react, @types/react-dom, typescript as in apps/laman), `tsconfig.json` (same shape as apps/laman/tsconfig.json), `next-env.d.ts`, `next.config.ts` (next-intl plugin, transpilePackages for the three @rangka packages, output standalone, outputFileTracingRoot two levels up, poweredByHeader false, headers from `pengepalaHttp`), `konfig.json` (nama `__NAMA__`, lokaliti.lalai "ms", pengepala noindex true + "private, no-cache, no-transform", pwa with `__TAJUK_MS__`/`__TAJUK_EN__`, warnaTema "#1F3A33", warnaLatar "#F3F5F2", tetapan {}), `mesej/ms.json` + `mesej/en.json` (keys `aplikasi.nama`, `aplikasi.tajuk`, `aplikasi.pengenalan`, `aplikasi.garis` ("rangka · __NAMA__"), `aplikasi.bahasa`, `aplikasi.lokaliti.ms`/`.en`, `tiada.tajuk`, `tiada.penerangan`, `tiada.utama`; BM in ms.json and English in en.json, written for a new empty app), `src/konfig.ts` (`export const konfig = muatKonfig(json)`), `src/i18n/routing.ts`, `src/i18n/request.ts` (core messages from `@rangka/teras/mesej/<locale>.json` merged with the app messages via `gabungMesej`), `src/i18n/navigation.ts`, `src/proxy.ts` (next-intl middleware, matcher skips api, _next and paths with a dot), `src/app/manifest.ts` (`manifestDari`), `src/app/[locale]/layout.tsx` (html lang, `@rangka/ui/tokens.css`, the two Google fonts used by apps/laman layout as CSS variables `--fon-tajuk-muat`/`--fon-badan-muat`, NextIntlClientProvider, metadata title from `aplikasi.nama`), `src/app/[locale]/page.tsx` (a simple bilingual home: app name bar with a language switch built from `TogolBahasa` of `@rangka/ui/kerangka` through a small `src/kerangka/Pautan.tsx` + `src/kerangka/TogolBahasaApp.tsx` adapter, `GarisUkur` with `aplikasi.garis`, h1 `aplikasi.tajuk`, paragraph `aplikasi.pengenalan`), `src/app/[locale]/not-found.tsx` + `src/app/not-found.tsx`, `src/app/[locale]/aplikasi.module.css` (tokens from packages/ui/tokens.css only, no raw hex, no backdrop-filter/blur, 44 px touch targets, no overflow at 320 px), `public/ikon/aplikasi.svg` (a simple original line-art frame icon using currentColor-free fixed stroke is fine for an icon file).
  Keep each template code file short: anything longer than a few lines belongs in `@rangka/aplikasi` or `@rangka/ui`.
- Tests `packages/penjana/src/penjana.test.mjs`: semakNama accepts "tempah", rejects "Tempah", "1abc", "a", "laman" (reserved) and a name in `sedia`; portSeterusnya([3100,3101],3101) = 3102 and ([],3101) = 3101; rancangFail replaces tokens in paths and contents; a test that loads the REAL template folder through `src/fail.mjs`, plans it for "contoh", and asserts: no `__` token is left anywhere, the plan has `package.json`, `konfig.json`, `mesej/ms.json`, `mesej/en.json`, `src/app/[locale]/page.tsx`; ms.json and en.json of the plan have identical key sets; the planned konfig.json passes `muatKonfig` from `@rangka/aplikasi` (import it by relative path ../../aplikasi/src/konfig.ts is NOT possible from .mjs — instead parse the JSON and check nama, lokaliti.lalai and pwa fields exist).

List every file you created or changed, and anything you could not do.
```

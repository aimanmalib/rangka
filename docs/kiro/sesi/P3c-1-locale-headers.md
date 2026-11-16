# P3c-1 — Accept-Language default, noindex/no-transform headers, standalone output

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`)
- **Start / end (UTC):** 2026-11-16T19:15:38Z → 2026-11-16T19:16:20Z
- **Credits:** sessions P3c-1, P3c-2 and P3c-3 together used **2.42** (`/usage` kiroween-26: 0.00 → 2.42 of 4000). `--no-interactive` prints no per-session figure and `/usage` was read only before session 1 and after session 3, so the split per session is not known.
- **Kiro features used:** steering (`.kiro/steering/*` loaded automatically), file read/write tools in the workspace. No custom agent or hooks yet (those arrive in P4).
- **Files written by Kiro:** `apps/laman/konfig.json`, `apps/laman/src/lib/konfigLaman.ts`, `apps/laman/src/lib/konfigLaman.test.ts`, `apps/laman/src/i18n/routing.ts`, `apps/laman/next.config.ts`.

## Kiro's own report
Kiro validated `konfig.json` with hand-written type guards instead of zod (`apps/laman` does not depend on zod) and warned that `next.config.ts` importing TypeScript from `@rangka/teras` might not load. Measured: it loads (`Running next.config.ts took 4.6s`).

## Checked by Claude Code (orchestrator)
- `tsc --noEmit` (apps/laman) clean; `vitest run apps/laman/src/lib/konfigLaman.test.ts` 6/6 passed.
- `next build` then failed on a **pre-existing** bug (`useSearchParams()` outside `<Suspense>` on `/[locale]/masuk`; a production build had never been run before) — fixed by Kiro in session P3c-3.
- Standalone server (`node .next/standalone/apps/laman/server.js`, port 3197): `/` with `Accept-Language: en-US` → 307 `/en`; `ms-MY,ms` → 307 `/ms`; `fr-FR` → `/en`; none → `/en`. `/en` 200 with `X-Robots-Tag: noindex, nofollow` and `Cache-Control: private, no-cache, no-transform`; `/api/auth/get-session` keeps `cache-control: no-store` plus `X-Robots-Tag`.
- Claude Code ran `biome check --write` (import order and line formatting only) on the Kiro files; no other edits.

## Prompt

```text
Task P3c-1 for the Rangka monorepo (Next.js 16.4 app in apps/laman, next-intl 4.14). Do not run any commands; only create/edit the files named below. TypeScript strict, no `any`, ESM, extensionless relative imports. Keep comments short (BM/EN like the rest of the code). Read apps/laman/AGENTS.md and the Next 16 docs in apps/laman/node_modules/next/dist/docs/ if you need API details (Next 16 uses src/proxy.ts instead of middleware.ts).

Goal: the app will be deployed at a public URL. Visitors hitting `/` must land on `/en` unless their browser prefers Malay (`Accept-Language: ms...` → `/ms`). Every response must carry `X-Robots-Tag: noindex, nofollow` while the site is pre-launch, and HTML pages must carry `Cache-Control: private, no-cache, no-transform` (Cloudflare otherwise rewrites HTML and injects scripts; Next honours a Cache-Control set from next.config headers()). No values hard-coded in code: they live in apps/laman/konfig.json.

1. apps/laman/konfig.json — keep the existing "audit" block; add:
   "lokaliti": { "lalai": "en" },
   "pengepala": { "noindex": true, "cacheHtml": "private, no-cache, no-transform" }
2. apps/laman/src/lib/konfigLaman.ts (new) — import konfig.json (`with { type: "json" }`), validate it with zod 4 (zod is a dependency of @rangka/teras; import it as `zod` — if apps/laman cannot resolve it, validate by hand with type guards instead) and export typed `konfigLaman` plus two pure helpers:
   - `lokalitiLalaiLaman(): Lokaliti` — returns konfig.lokaliti.lalai, must be one of `lokaliti` from "@rangka/teras" (throw a clear error otherwise).
   - `pengepalaLaman(): { source: string; headers: { key: string; value: string }[] }[]` — returns the array for next.config `headers()`: (a) when noindex is true, `{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }`; (b) always the HTML rule `{ source: "/((?!_next/|api/|.*\\.[a-z0-9]+$).*)", headers: [{ key: "Cache-Control", value: konfig.pengepala.cacheHtml }] }` (paths with a file extension and /_next assets keep Next's own immutable caching).
   This file must not import anything from next/* so next.config.ts can use it.
3. apps/laman/src/lib/konfigLaman.test.ts (new, vitest) — test BEHAVIOUR with fixtures, not the owner's current config values: write the two helpers so they accept an optional config object argument (defaulting to the parsed konfig.json) and test: invalid locale throws; noindex false → no X-Robots-Tag rule; noindex true → rule present for "/:path*"; the HTML rule regex (compile `new RegExp("^" + source + "$")`) matches "/", "/en", "/ms/o/demo/tetapan" and does NOT match "/_next/static/chunks/a.js", "/favicon.ico", "/api/auth/session".
4. apps/laman/src/i18n/routing.ts — `defaultLocale: lokalitiLalaiLaman()`, keep `locales: lokaliti`, `localePrefix: "always"`, and set `localeDetection: true` explicitly (next-intl negotiates Accept-Language against locales and falls back to defaultLocale).
5. apps/laman/next.config.ts — keep transpilePackages and the next-intl plugin; add `output: "standalone"`, `outputFileTracingRoot` = the monorepo root (path.join(__dirname-equivalent, "../..") — use `fileURLToPath(new URL("../..", import.meta.url))` style or `path.resolve(process.cwd(), "../..")` whichever works in a next.config.ts), `poweredByHeader: false`, and `async headers() { return pengepalaLaman(); }`.

Do not touch other files.
```

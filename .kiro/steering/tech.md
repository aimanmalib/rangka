---
inclusion: always
---

# Tech — Rangka stack and rules

## Stack (Decision D1)

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces |
| Framework | Next.js App Router |
| Language | TypeScript — strict mode, no `any` |
| Database | SQLite via Drizzle ORM (migrations required) |
| Auth | better-auth (MIT) — roles: pentadbir / staf / pengguna |
| i18n | next-intl — BM default, EN second locale |
| UI | Tailwind + shadcn/ui components copied into `packages/ui` (MIT) |
| Testing | vitest (unit/integration) + Playwright WebKit iPhone 13 (e2e) |
| CI | Depot — `.depot/workflows/gerbang.yml` (pnpm-web template) |

## Commands

```bash
pnpm dev              # start all apps in parallel
pnpm build            # build all packages and apps
pnpm test             # vitest across all packages
pnpm e2e              # Playwright WebKit iPhone 13
pnpm semak-i18n       # verify BM/EN keys match (blocks CI)
pnpm rangka baharu <nama>   # scaffold a new app from the skeleton
```

## Testing rules

- Tests must **not lock owner-editable data** — settings, names, limits, hours, prices.
  Use fixtures; never hardcode business config values in assertions.
- All tests must pass in a **clean clone** with only `pnpm install` and `pnpm db:seed`.
- Every new feature and every bug fix gets a test. No exceptions.
- vitest covers pure logic and server actions; Playwright covers full user flows.
- The CI gate (`scripts/gerbang-ujian.sh`) must exit 0 locally before pushing.

## Hard constraints

**No `backdrop-filter` or animated `filter: blur`.**
WebKit on iPhone 13 crashes or renders incorrectly. This is a known issue and is
non-negotiable. Use solid backgrounds or borders instead.

**Small commits — < 1 500 added lines per commit.**
The CI gate rejects commits that exceed this. This is a hackathon requirement (proof
of incremental, Kiro-driven development). Split work into focused commits.

**No single source file > 600 lines.**
If a file grows past 600 lines, extract shared logic into `packages/teras` or a
sibling module before the next commit.

**No duplicated code.**
Shared logic always goes to `packages/`. Never copy-paste between apps.

**All product code is written through `kiro-cli`.**
Changes to `apps/`, `packages/`, and `konsep/` require a matching session log in
`docs/kiro/sesi/`. The CI gate enforces this.

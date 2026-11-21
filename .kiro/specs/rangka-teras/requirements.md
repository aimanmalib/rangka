# Requirements — rangka-teras (the skeleton)

Rangka is a bilingual (BM default, EN) multi-tenant SaaS skeleton for Malaysian schools and SMEs. Two different apps
(K1: Tempah facility booking, Hadir QR attendance) are built on top of it. This spec covers the skeleton only:
`packages/teras`, `packages/ui`, `apps/laman`, the generator and the repo tooling. Source: PRD §3–§4.2, decisions D1–D5.

## R1 — Monorepo and tooling
**User story:** As a developer, I want one pnpm workspace with strict TypeScript, so that the skeleton and every app share code and checks.
- WHEN a developer runs `pnpm install` at the root THEN the system SHALL install all workspace packages from `pnpm-lock.yaml`.
- WHEN `pnpm typecheck` runs THEN the system SHALL type-check every package with `strict: true` and fail on any error.
- WHEN `pnpm test` runs THEN the system SHALL run vitest for every package that has tests and fail on any failing test.
- WHEN `pnpm lint` runs THEN the system SHALL lint the workspace with one shared config and fail on errors.
- WHEN `bash scripts/gerbang-ujian.sh` runs THEN the system SHALL run install, lint, typecheck, test, `semak-i18n` and (only when `e2e/`
  exists) Playwright WebKit iPhone 13, stopping at the first failure with a non-zero exit code.

## R2 — Bilingual from day one
**User story:** As a school admin, I want every screen in Bahasa Melayu or English, so that staff can use their preferred language.
- WHEN any UI text is rendered THEN the system SHALL read it from message JSON files (`mesej/ms.json`, `mesej/en.json`), never from code.
- WHEN no locale is chosen THEN the system SHALL use `ms`.
- WHEN `pnpm semak-i18n` runs THEN the system SHALL compare every `ms.json`/`en.json` pair in the repo and exit non-zero listing any key
  present in one file but missing in the other, or any empty value.
- WHEN a user switches language THEN the system SHALL keep the same page and persist the choice.

## R3 — Organisations (tenants)
**User story:** As an operator, I want each organisation to live under its own slug, so that one deployment serves many schools/SMEs.
- WHEN an organisation is created THEN the system SHALL require a unique lowercase slug (`a-z`, `0-9`, `-`, 3–40 chars).
- WHEN a request targets a slug THEN the system SHALL scope every query to that organisation.

## R4 — Users and roles
**User story:** As a pentadbir, I want staff and users with different permissions, so that only admins change settings.
- The system SHALL support roles `pentadbir`, `staf`, `pengguna` per organisation (a user may belong to several organisations).
- WHEN a user without `pentadbir` opens an admin screen THEN the system SHALL refuse with a translated message.
- Sign-in uses better-auth (email + password for the demo); passwords are never logged.

## R5 — Organisation settings in the database (change without code)
**User story:** As a pentadbir, I want to change name, logo, colours, time zone, opening hours and headline text from a screen,
so that I never need a developer.
- The system SHALL store settings per organisation in the DB with defaults from one config file, validated by a schema.
- WHEN a pentadbir saves settings THEN the system SHALL validate them, persist them and record an audit entry.
- Bilingual settings (headline text) SHALL be stored for both `ms` and `en`.

## R6 — Audit log
- WHEN settings, roles or app records change THEN the system SHALL append an audit entry (organisation, actor, action, target, time).
- Audit entries SHALL be read-only from the UI.

## R7 — UI kit and app shell
**User story:** As a phone user, I want a fast, clear interface that works on an iPhone 13 and a 320 px screen.
- `packages/ui` SHALL hold the design tokens from `docs/REKA.md` in one place and the shared components (form, table, calendar,
  empty, error, shell with phone navigation and BM/EN toggle).
- Pages SHALL have no horizontal overflow at 320 px and on WebKit iPhone 13; touch targets ≥ 44 px; visible keyboard focus.
- The system SHALL NOT use `backdrop-filter` or animated `filter: blur`.
- Each organisation's colour setting SHALL theme the shell through CSS variables.

## R8 — Generator and MCP
**User story:** As a developer, I want `pnpm rangka baharu <nama>` to create a new app on the skeleton in one command.
- WHEN the generator runs THEN the system SHALL create `apps/<nama>` with shell, `mesej/{ms,en}.json`, a settings entry and a passing
  typecheck; it SHALL refuse an existing name or an invalid slug.
- A small MCP server `packages/mcp-rangka` SHALL expose: list modules, settings schema, create screen from spec.

## R9 — Demo data
- `pnpm seed` SHALL create fictional organisations, users and settings only (no real personal data).

## R10 — X-ray mode (visible skeleton)
**User story:** As a judge or developer, I want to see which parts of a screen come from the shared skeleton, so that I can tell what
is reused and what is specific to the app.
- WHEN the user presses the key `X` (outside a text field) or uses the X-ray toggle THEN the system SHALL draw a measuring line (`--pensel`)
  and a label around every skeleton block on the current screen of Tempah and of Hadir, and SHALL show a short summary of how much of the
  code the app loads comes from the skeleton.
- A label SHALL name the block, the requirement it implements, the Kiro session that first built it and the credits spent on it
  (for example "rangka · navigasi · R7 · sesi P4b-1 · 9.12 kredit"). Credits that no log or ledger gives SHALL be left out, never estimated.
- The percentage and every label SHALL come from generated files (`asal-usul.json`, `peratus.json`) built by scripts in the repo from the source
  tree, the session logs and the credit ledger. No number or session id SHALL be typed by hand in a component or a message file.
- X-ray mode SHALL be off by default and SHALL NOT change the layout: the lines and labels are an overlay, so no element moves or reflows.
- All text of the mode SHALL come from the message files in BM and EN (R2). The mode SHALL NOT use `backdrop-filter` or `filter: blur` (R7),
  and with `prefers-reduced-motion` it SHALL NOT animate.
- IF a generated file no longer matches the repo THEN `pnpm xray:jana --semak` style checks SHALL fail with the message "run pnpm xray:jana".

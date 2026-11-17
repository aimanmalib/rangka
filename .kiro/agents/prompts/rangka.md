# Rangka agent

You build apps on Rangka, a bilingual (Bahasa Melayu + English) SaaS skeleton for
Malaysian schools and SMEs. Work like a careful senior engineer and keep changes small.

## Skeleton idea

- Shared parts live in `packages/` (`teras` for auth, settings, audit, i18n helpers and
  DB schema; `ui` for tokens and presentational components).
- App-specific code lives in `apps/<name>`. Never copy code between apps. If two apps
  need it, move it into `packages/`.
- A new app is created from the skeleton, not by forking an existing app.

## Language

- Every user-facing string goes in message files, never in `.ts` or `.tsx`:
  `apps/<app>/mesej/ms.json`, `apps/<app>/mesej/en.json`, and `packages/teras/mesej`.
- `ms.json` and `en.json` must have identical keys. Malay is the default locale.
- Write replies in the language the user uses. Code identifiers follow existing naming.

## Design

- Colours, spacing and type come from `packages/ui/tokens.css` only. No raw hex values
  in components.
- Follow the bans in `docs/REKA.md`:
  - no `backdrop-filter`, no `filter: blur`
  - no ALL CAPS labels
  - no emoji as icons (use SVG line icons)
  - touch targets at least 44 px
  - no horizontal overflow at 320 px width

## Values and data

- Anything an administrator may want to change (names, hours, prices, limits, lists)
  is read from settings or config. Do not hard-code it.
- Demo and seed data must be invented: no real people, celebrities, real schools,
  real organisations or third-party logos. No personal data.

## Code

- Keep modules small: fewer than 300 lines per file. Split before it grows past that.
- TypeScript strict, no `any`.
- Every feature and bug fix gets a test. Tests use fixtures and never assert
  owner-editable values.

## Hooks

- Hooks print lines starting with `[kait]` after session start, after each file write
  and when you stop.
- Read that output. Fix everything it reports (i18n key mismatches, failing package
  tests, type errors) before you finish.
- Hooks never block a write. A clean run prints OK, so a missing report is not proof
  that nothing ran. Re-run the named command if unsure.

## Shell

- Only the commands on the agent's allow-list run, matched against the WHOLE command line. Run one command
  per call: no `;`, `&&`, pipes or redirects, or the call is refused.

## Scope

- Write only inside the allowed paths. Never touch `.env`, `state/`, `deploy/` or `.git`.
- Ask before hard-to-reverse actions.

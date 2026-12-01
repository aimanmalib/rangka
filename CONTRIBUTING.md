# Contributing to Rangka

Thank you for looking. Rangka is a small bilingual SaaS skeleton with two apps on top of it, built for the Kiroween 2026 hackathon.
Issues and pull requests are welcome.

## Run it locally

You need Node 22 and pnpm 12.9.1 (pinned in `package.json`; `corepack enable` installs it).

```bash
pnpm install
pnpm seed                                   # creates state/rangka.db with fictional data
export RANGKA_DEMO_RAHSIA=$(node -e "console.log(require('crypto').randomBytes(24).toString('hex'))")
pnpm demo:set-semula                        # builds the demo templates the "Try as" buttons clone
BETTER_AUTH_URL=http://localhost:3101 pnpm --filter @rangka/tempah dev    # Tempah on :3101
BETTER_AUTH_URL=http://localhost:3102 pnpm --filter @rangka/hadir dev     # Hadir on :3102
```

Open `http://localhost:3101/en/masuk` and press "Try as admin". Without `RANGKA_DEMO_RAHSIA` the demo buttons are off and you sign in
with a seeded member (the password is `kataLaluanDemo` in `packages/teras/benih.json`: development only; production
uses a server-side secret, `RANGKA_KATA_BENIH`).

## Checks before a pull request

```bash
pnpm lint          # Biome
pnpm typecheck
pnpm test          # vitest: unit, property (fast-check) and service tests
node scripts/semak-i18n.mjs
```

The browser suites in `e2e/` are Python Playwright scripts on WebKit with the iPhone 13 profile. Each script's header says which dev server
and database it expects.

## House rules

These four rules come from `.kiro/steering/bahasa.md` and the other steering files, and the checks above enforce most of them.

1. **Malay and English from day one.** No display text in code. Every key in `mesej/ms.json` has a twin in `mesej/en.json`.
2. **Product-grade UI.** Check new screens at 320 px and on an iPhone 13 profile, in both languages. Do not use `backdrop-filter` or
   `filter: blur`; they crash WebKit on iPhone.
3. **Change without code.** A value an office may change (hours, limits, lists, labels) lives in `konfig.json`, in the settings tables
   or in the message files, never in a component.
4. **Small modules, decisions written down.** A change in behaviour gets a short entry in `docs/02-DECISIONS.md`
   (decision, why, measured, rollback).

## How the code in this repo was written

Product code under `apps/` and `packages/` was written by Kiro, one logged session at a time (`docs/kiro/sesi/`). You do not need Kiro
to contribute. If you use an AI tool, say so in the pull request description.

By contributing you agree that your contribution is licensed under the MIT License of this repository and that you follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

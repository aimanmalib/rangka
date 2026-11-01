---
inclusion: always
---

# Bahasa & values — four fixed rules for Rangka

These four rules apply to every file, every commit, every session. They do not change
without a new entry in `docs/02-DECISIONS.md` with a rollback note.

---

## 1. Malay + English from day one

- All UI text lives in message JSON files only. **Never** embed display strings in
  product code (`.tsx`, `.ts`, server actions).
  - `packages/teras/messages/ms.json` — Bahasa Melayu (default locale)
  - `packages/teras/messages/en.json` — English
  - Each app adds its own `messages/ms.json` + `messages/en.json` with the same key
    structure.
- **Keys must match exactly** across both files. The `pnpm semak-i18n` hook rejects
  any commit where BM and EN keys differ. This runs as a Kiro hook and a CI gate.
- Malay is the default locale (`defaultLocale: 'ms'` in next-intl config).
- The locale toggle (BM/EN) appears in the top bar on every screen.
- Static concept sketches (`konsep/`) are exempt from this rule.

---

## 2. Product-grade UI, tested on small screens

- All visual decisions follow the tokens in `docs/REKA.md`. Token names (`--kapur`,
  `--papan`, `--pensel`, `--semak`, etc.) are the single source of truth; they live
  in `packages/ui` as CSS custom properties.
- Every UI change is tested on **WebKit iPhone 13** (Playwright) and at **320 px width**.
- `scrollWidth <= clientWidth` at 320 px — no horizontal overflow. Ever.
- Touch targets ≥ 44 px. Keyboard focus ring: 2 px `--pensel` outline, 2 px offset.
- **Prohibited:** `backdrop-filter`, `filter: blur` (animated or static — WebKit crash),
  decorative gradients, uniform card shadows, ALL-CAPS labels, `→` on every button,
  emoji as icons (use 1.75 px SVG line icons), decorative 01/02/03 numbering.

---

## 3. Every owner-editable value lives in DB settings or config

If a pentadbir may ever want to change a value — name, logo, colour, operating hours,
room list, staff list, price, limit, policy text, welcome message — it **must** be stored
in the database `settings` table or a config file with an admin screen.

- Code **reads** config; code **does not hard-store** business values.
- `.env` holds only secrets (auth secret, SMTP credentials) and infrastructure URLs.
  Never put business config in `.env`.
- The pentadbir settings screen is part of `packages/teras` (shared across all apps).
- Tests must not assert specific owner-editable values — seed fixtures provide them.

---

## 4. Small modules, decisions recorded

- Every source file ≤ 600 lines (enforced; see `steering/structure.md`).
- Every significant architectural or product decision is recorded in
  `docs/02-DECISIONS.md` with: decision, reason, measurement/gate, and **rollback note**.
- Every Kiro session that produces product code is logged in `docs/kiro/sesi/`.
- Commits are small (< 1 500 added lines). The CI gate rejects oversized commits.

---

## Always

- All demo and seed data is **fictional** (rekaan). No real people, real places, or real
  organisations. Example: "SK Taman Seri Cempaka", "Bengkel Jaya Motor".
- Never copy code from other repositories. OSS references (patterns, docs) are fine;
  forking or copy-pasting is not.
- No personal data (PII) in the codebase, logs, or demo seeds.

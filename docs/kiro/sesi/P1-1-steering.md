# P1-1 — steering

- Alat: `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write` (model `auto`, akaun pemilik, pelan KIRO FREE)
- Mula: 2026-11-01T03:09:45Z · Tamat: 2026-11-01T03:10:48Z · Panggilan alat Kiro: 16
- Kredit (anggaran dari `/usage` sebelum/selepas): 0.92
- Fail disentuh: .kiro/steering/{product,tech,structure,bahasa}.md

## Prompt

```text
You are working in the repo "rangka" (Kiroween Hackathon 2026, Skeleton Crew category). Create Kiro steering files in .kiro/steering/ (create the folder). Read docs/PRD-hackathon-kiroween-2026-pemilik-join-1-n.md, docs/02-DECISIONS.md and docs/REKA.md first.

Write exactly these four files, each concise (40-90 lines), English with short Malay terms where they are product vocabulary:
1. .kiro/steering/product.md — what Rangka is (bilingual BM/EN config-driven multi-tenant SaaS skeleton for Malaysian schools and SMEs) + the two apps built on it (default K1: Tempah facility booking, Hadir QR attendance), users (pentadbir, pengguna harian, pembangun), out of scope list from PRD section 3.
2. .kiro/steering/tech.md — stack from decision D1 (pnpm monorepo, Next.js App Router, strict TypeScript, SQLite + Drizzle, better-auth, next-intl, Tailwind, vitest, Playwright WebKit iPhone 13), commands, testing rules (tests must not lock owner-editable data; run in clean clone), no backdrop-filter / animated filter blur (WebKit crash), small commits (< 1500 added lines).
3. .kiro/steering/structure.md — folder layout: packages/teras, packages/ui, packages/mcp-rangka, apps/laman, apps/tempah, apps/hadir, konsep/, e2e/, .kiro/specs/<module>/{requirements,design,tasks}.md, docs/kiro/sesi/ logs; files <= 600 lines; no duplicated code — shared code goes to packages.
4. .kiro/steering/bahasa.md — the four fixed values: (1) Malay + English from day one, all UI text in message JSON files (messages/ms.json, messages/en.json with identical keys), Malay is default locale; (2) product-grade UI following docs/REKA.md tokens, tested on WebKit iPhone 13 and 320px width with no horizontal overflow; (3) every value an owner may change (names, limits, hours, lists, prices, text) lives in DB settings or config with an admin screen — code reads, code does not store; (4) small modules, decisions recorded in docs/02-DECISIONS.md with a rollback note. Also: all demo data is fictional; never copy code from other repositories; no personal data.

Each file must start with front matter:
---
inclusion: always
---
Do not create or modify any other file.
```

## Ringkasan output Kiro (akhir sesi, verbatim)

> All four files are in place. Here's what was written:
> **`.kiro/steering/product.md`** (50 lines) — what Rangka is, the two K1 apps (Tempah + Hadir), the three user roles (pentadbir / pengguna harian / pembangun), and the full out-of-scope list from PRD §3.
> **`.kiro/steering/tech.md`** (60 lines) — the D1 stack table, all pnpm commands, testing rules (no locked owner-editable data, clean-clone requirement), the WebKit `backdrop-filter` ban, the < 1 500 line commit rule, and the Kiro-built-code requirement.
> **`.kiro/steering/structure.md`** (64 lines) — the full monorepo tree (packages/teras, packages/ui, packages/mcp-rangka, apps/laman, apps/tempah, apps/hadir, konsep/, e2e/, .kiro/specs/), the 600-line file limit, the no-duplication rule, and the three-file spec format per module.
> **`.kiro/steering/bahasa.md`** (72 lines) — the four fixed values: (1) BM default + EN, all text in message JSON, semak-i18n gate; (2) REKA.md tokens, WebKit + 320 px tested, all prohibitions; (3) every owner-editable value in DB settings with admin screen, never in code or .env; (4) small modules, decisions in 02-DECISIONS.md with rollback notes, Kiro session logs. Plus the always-on rules: fictional demo data, no copied code, no PII.

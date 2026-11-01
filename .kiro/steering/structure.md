---
inclusion: always
---

# Structure — Rangka folder layout

## Monorepo layout

```
rangka/
├── packages/
│   ├── teras/          # shared skeleton: auth, settings, audit, i18n helpers, DB schema
│   ├── ui/             # design tokens + shadcn components (copied, MIT)
│   └── mcp-rangka/     # MCP server exposing Rangka context to Kiro
├── apps/
│   ├── laman/          # rangka homepage + live demo (rangka.sasateguh.com)
│   ├── tempah/         # App A — facility booking (tempah-rangka.sasateguh.com)
│   └── hadir/          # App B — QR attendance (hadir-rangka.sasateguh.com)
├── konsep/             # static concept sketches (K1/K2/K3) — not deployed
│   ├── k1/
│   ├── k2/
│   └── k3/
├── e2e/                # Playwright tests (WebKit iPhone 13)
├── .kiro/
│   ├── steering/       # these files
│   └── specs/
│       └── <module>/
│           ├── requirements.md
│           ├── design.md
│           └── tasks.md
├── docs/
│   ├── kiro/
│   │   ├── sesi/       # per-session Kiro logs (*.md)
│   │   └── kredit.tsv  # Kiro credit usage tracking
│   ├── PRD-*.md
│   ├── 02-DECISIONS.md
│   └── REKA.md
└── scripts/            # gerbang-ujian.sh, semak-i18n, semak-syarat.sh
```

## File size limit

**No file may exceed 600 lines.** When a file approaches this limit:
1. Extract reusable logic to `packages/teras` or a dedicated module.
2. Split large components into smaller sub-components inside the same feature folder.
3. Record any significant structural decision in `docs/02-DECISIONS.md`.

## Code sharing rules

- Logic used by more than one app **must** live in `packages/teras` or `packages/ui`.
- Never copy-paste between `apps/`. Import instead.
- `packages/ui` contains only presentational components and design tokens.
  Business logic stays in `packages/teras`.
- `packages/mcp-rangka` exposes read-only context (schema, settings shape, routes)
  to the Kiro MCP server. No write operations.

## Specs per module

Every feature module has a spec folder at `.kiro/specs/<module>/` with:
- `requirements.md` — what it must do (user stories, acceptance criteria)
- `design.md` — how it works (data model, API shape, component tree)
- `tasks.md` — ordered implementation checklist linked to commits

Required modules before submission: `teras`, `tempah`, `hadir`.

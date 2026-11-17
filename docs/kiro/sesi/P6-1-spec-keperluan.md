# P6-1 — Spec `tempah`, phase 1: requirements (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T11:52:39Z → 2026-11-17T11:54:56Z
- **Credits:** see P6-2: **9.61** for P6-1 + P6-2 together (`/usage` kiroween-26: 76.14 → 85.75 of 4000, read before P6-1 and after P6-2).
- **Kiro features used:** spec workflow (requirements phase, EARS criteria), custom agent `rangka` (steering + specs + REKA as resources),
  MCP tools `@rangka/senarai_modul`, `@rangka/skema_tetapan`, `@rangka/keperluan_spec` (all `Completed`), agent hook `postToolUse`.
- **File written by Kiro:** `.kiro/specs/tempah/requirements.md` (R1–R14, Out of scope, Build phases P6/P7/P8).

## Hooks — what they printed (quoted from `KAIT_LOG`)
- `selepas-tulis .kiro/specs/tempah/requirements.md [kait] no check applies` (a spec file has no i18n or vitest check).

## Note on Kiro's report
- Kiro's closing message said the file "already existed" and that it overwrote it with the same text. Measured: before the session
  `git status` was clean and `.kiro/specs/` held only `rangka-teras`; the session output shows one `Creating requirements.md` and
  `KAIT_LOG` shows one write. The file is new work from this session; the claim in its report is wrong.

## Edited by Claude Code (orchestrator)
- Nothing in the spec. Claude wrote the prompt below and read the result.

## Prompt

```text
Task P6-1 (Rangka): write the REQUIREMENTS phase of a new Kiro spec for the first app, Tempah. Create ONE file: `.kiro/specs/tempah/requirements.md`. Do not write design.md or tasks.md yet (later phases). Do not write code.

Before writing, read: `.kiro/specs/rangka-teras/requirements.md` (format and the skeleton requirements R1–R9 that Tempah builds on), `.kiro/steering/product.md`, `.kiro/steering/structure.md`, `.kiro/steering/tech.md`, `docs/REKA.md`, `konsep/k1/index.html` (the approved concept screens for Tempah), `packages/teras/src/tetapan/skema.ts` and `packages/teras/src/db/skema.ts`. Call the MCP tools `@rangka/senarai_modul` and `@rangka/skema_tetapan` and `@rangka/keperluan_spec` (spec `rangka-teras`) so the requirements reuse what the skeleton already provides instead of re-specifying it.

Product brief (from the owner's plan): Tempah lets a school or small organisation book shared resources (rooms, labs, the hall, equipment such as a projector). It is app A on the Rangka skeleton (`apps/tempah`, generated with `pnpm rangka baharu tempah`). Core flow for this phase of work: resources (sumber) per organisation; bookable time slots derived from the organisation's operating hours in skeleton settings plus Tempah's own settings; making a booking (tempahan); overlapping bookings for the same resource are rejected. Later phases (write requirements for them too, so the spec is complete, but mark which build phase each belongs to): approval and roles (pentadbir approves, staf/teacher books, pengguna views), phone layout, Tempah-specific settings on the admin settings screen (booking limits, slot length, how far ahead, whether approval is required, the resource list), a simple report/CSV and a printable QR per resource.

Rules for the requirements:
- Same format as rangka-teras: numbered `## R<n> — <title>`, a **User story** line, then EARS acceptance criteria (`WHEN … THEN the system SHALL …`, `IF … THEN …`, `WHILE …`). English text; use the Malay domain words (sumber, tempahan, slot, pentadbir, staf) with the English meaning on first use.
- Every limit or list that an owner could change (slot length, max booking length, how many days ahead, approval on/off, resource types) is a SETTING with a default, never a fixed number in code — say so in the criteria.
- Time: bookings are stored as UTC instants; the organisation's `zonMasa` setting decides how slots are shown and which day a slot belongs to. Overlap means half-open intervals [mula, tamat) intersect: back-to-back bookings (one ends 10:00, next starts 10:00) are allowed.
- Which statuses block a slot (e.g. pending and approved block; rejected and cancelled do not) must be explicit.
- Bilingual BM + EN for every user-facing text (skeleton R2); every query scoped to the organisation (skeleton R3); every change recorded in the audit log (skeleton R6).
- Demo data is fictional only (no real people, no real schools).
- End the file with a short "## Out of scope" list (payments, WhatsApp, native apps, recurring bookings unless you judge them needed) and a "## Build phases" table mapping each R to P6 (core model and flow), P7 (approval, roles, phone, settings screen, e2e) or P8 (report, CSV, QR, polish).

Keep it focused: about 10–14 requirements. List the file you wrote and any assumption you made.
```

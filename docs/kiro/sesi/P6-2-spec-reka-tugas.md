# P6-2 — Spec `tempah`, phases 2 and 3: design (with Correctness properties) and tasks (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T11:55:36Z → 2026-11-17T12:02:21Z
- **Credits:** **9.61** for P6-1 + P6-2 together (`/usage` kiroween-26: 76.14 → 85.75 of 4000).
- **Kiro features used:** spec workflow (design phase with a `## Correctness properties` section P1–P16 naming requirements and
  fast-check generators; tasks phase with `_Requirements_` / `_Properties_` links), custom agent `rangka`, agent hook `postToolUse`, file tools.
- **Files written by Kiro:** `.kiro/specs/tempah/design.md`, `.kiro/specs/tempah/tasks.md` (13 P6 tasks, P7 tasks 14–20, P8 tasks 21–24).
- Kiro read the teras DB, settings, access and audit code, the generator template and the laman sign-in code before writing. It tried one
  shell command (`cat package.json …; grep … drizzle-orm … libsql`), which the agent's command allow-list refused; it used grep instead.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- Four lines `selepas-tulis .kiro/specs/tempah/design.md [kait] no check applies` / `… tasks.md …` (12:01:05Z–12:01:57Z).

## Decisions Kiro raised, and what the orchestrator did with them
- Settings in their own table `tetapan_tempah` (teras `simpanTetapan` strips unknown keys); sumber as a table; atomic
  `INSERT … SELECT … WHERE NOT EXISTS` in a write transaction plus overlap triggers as a backstop; P6 grid read-only with no booker names
  (sign-in is P7). Recorded as D17 in `docs/02-DECISIONS.md`.
- Kiro marked task 13 (deploy plumbing) and task 14 (extract laman sign-in glue) "ask the owner first". The owner is not asked technical
  questions on this project: task 13 moves to P12 (deploy), task 14 stays in P7 as a technical decision (D17).
- Kiro again wrote that a draft was "already in its context". Measured: neither file existed before this session (clean tree).

## Prompt

```text
Task P6-2 (Rangka): the DESIGN and TASKS phases of the Kiro spec `tempah`. Read `.kiro/specs/tempah/requirements.md` (written in the previous phase; it is the source of truth) and `.kiro/specs/rangka-teras/design.md` (format). Then write two files: `.kiro/specs/tempah/design.md` and `.kiro/specs/tempah/tasks.md`. No code in this session.

Facts about the repo to design against (read the files to confirm):
- `packages/teras` owns the shared libsql/Drizzle DB: `src/db/skema.ts` (organisasi, pengguna, ahli with peranan, tetapan as a JSON row per organisasi, audit), `src/db/sambung.ts` (`sambungDb(url)`, `migrasiDb(db, folder)` wraps drizzle `migrate`), `src/db/ujian.ts` (`dbUjian()` = in-memory DB with teras migrations), services `catatAudit`, settings service in `src/tetapan/servis.ts`, `pastikanPeranan` in `src/akses.ts`. Read them and reuse them; do not change their meaning.
- `apps/tempah` will be created by `pnpm rangka baharu tempah` (template in `packages/penjana/templat/`, glue in `packages/aplikasi`): Next.js 16 App Router + next-intl, `konfig.json` with a `tetapan` object, `mesej/{ms,en}.json`, `src/app/[locale]/…`. Look at the template so the design names real paths.
- Tempah owns its own tables (sumber, tempahan) in `apps/tempah/src/db/skema.ts` with its own Drizzle migrations folder `apps/tempah/drizzle` that run AFTER the teras migrations on the same database, with a separate migrations journal table (drizzle `migrate(db, { migrationsFolder, migrationsTable: "__drizzle_migrations_tempah" })`) so the two folders never skip each other's files.
- Tempah settings: decide the storage (requirements R3 leave it open: a separate key or row) and state why. Defaults live in one JSON file in `apps/tempah` and are validated by a zod schema.
- Atomic overlap check (R6): libsql/SQLite. Choose a mechanism (for example a single `INSERT … SELECT … WHERE NOT EXISTS (overlap)` statement, or a write transaction) and explain why it is atomic under concurrent requests.
- Time zones: Node 22 `Intl` only (no new date library) unless you justify one; slot derivation must handle DST per R4 even though Asia/Kuala_Lumpur has none.
- Tests: vitest. Property-based tests use `fast-check` (MIT, version 4.10.2).

design.md must contain: layout of `apps/tempah` (folders and files with one-line purposes), data model (tables, columns, indexes, statuses), settings schema + defaults, module boundaries (pure domain functions with no DB: slots, overlap, limits, time conversion; service layer with DB; routes/screens), the atomic booking algorithm, error keys (`ralat.tempah.*`), and a section titled exactly `## Correctness properties`: numbered properties P1…Pn, each written as "For all … , …", each naming the requirement(s) it validates and the fast-check generators it needs. At minimum: (a) no two blocking tempahan on the same sumber ever overlap after any sequence of create/approve/reject/cancel operations; (b) back-to-back is accepted; (c) overlap is symmetric and matches the half-open rule; (d) every derived slot lies inside opening hours, is on a slot-length step and slots of a day never overlap; (e) non-blocking statuses never block; (f) a booking that violates a settings limit is always rejected and the error key names the rule; (g) UTC → local → UTC round trip for slot starts; (h) organisation isolation: an operation in org A never reads or changes org B data.

tasks.md: same checkbox style as `.kiro/specs/rangka-teras/tasks.md`, each task with `_Requirements: R…_` and, where it implements a property, `_Properties: P…_`. Group by build phase. For P6 (this week) the tasks are: generate the app; Tempah tables + migrations + test DB helper; settings schema + defaults + storage; pure domain modules; booking service with the atomic overlap check and audit; fictional seed data for one demo organisation with several sumber and some tempahan; property tests (one test file per property group, generators shared); a READ-ONLY day grid page `/[locale]/o/[slug]` showing slots × active sumber for a date (selection, confirm and sign-in move to P7 together with R10, because booking needs a signed-in user). Then the P7 and P8 tasks unchecked.

Keep design.md focused (aim for 150–250 lines). List the files you wrote and any decision you think the owner should know.
```

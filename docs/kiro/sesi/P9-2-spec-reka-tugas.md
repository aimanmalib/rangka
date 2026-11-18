# P9-2 + P9-3 — Spec `hadir`, phases 2 and 3: design (with Correctness properties) and tasks (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** P9-2 2026-11-18T13:55:00Z → 14:00:37Z (rc 0, background run); P9-3 14:01:52Z → 14:02:40Z (rc 0)
- **Kiro sessions:** P9-2 `~/.kiro/sessions/cli/9ebeabfd-eb1a-42f1-b268-837bc58d90a4`, P9-3 `~/.kiro/sessions/cli/9f82c10f-5f23-47bf-8ebc-6415a9417bef` (`scripts/kiro-sesi.sh "Task P9-2"` / `"Task P9-3"` before `/usage`)
- **Credits:** **11.15** for P9-1 + P9-2 + P9-3 together (`/usage` kiroween-26: 420.74 → 431.89 of 4000; `/usage` was not called between them).
- **Kiro features used:** spec workflow (design phase with a `## Correctness properties` section P1–P19, each naming requirements and
  fast-check generators; tasks phase with `_Requirements_` / `_Properties_` links), custom agent `rangka`, agent hook `postToolUse`, file tools.
- **Files written by Kiro:** `.kiro/specs/hadir/design.md`, `.kiro/specs/hadir/tasks.md` (P9 tasks 1–22, P10 7 tasks, P11 7 tasks);
  P9-3 edited `requirements.md` R3, `tasks.md` and `design.md` (wording below).

## Hooks — what they printed (quoted from `KAIT_LOG`)
- P9-2: `13:59:20.573Z selepas-tulis .kiro/specs/hadir/design.md [kait] no check applies`, `14:00:12.101Z selepas-tulis .kiro/specs/hadir/tasks.md [kait] no check applies`.
- P9-3: nine `selepas-tulis … [kait] no check applies` lines for `tasks.md`, `requirements.md`, `design.md` (14:02:14Z–14:02:20Z).

## Decisions Kiro raised, and what the orchestrator did with them
- Table `sesi_hadir` (teras already has `sesi` for better-auth). Code of a window created lazily: unlocked read, then a write
  transaction with `INSERT … ON CONFLICT (sesi_id, tetingkap) DO NOTHING` and a re-read, so concurrent readers get one code; a new
  code differs from its neighbour windows. Lazy auto-close on the next request (no timer). "Already marked" wins over a wrong code.
- Seven moves out of `apps/tempah` into shared packages (result helpers, QR, CSV, permission pattern, time helpers to teras; the two
  panels to `@rangka/ui`; layout glue to `@rangka/aplikasi`) instead of copies. Kiro asked for owner approval on tasks 2–5 and on the
  deploy task 22. The owner is not asked technical questions on this project (D17): the moves are decision D36, deploy moves to P12
  (with Tempah task 13). P9-3 rewrote those sentences and added the manual-mark days setting and `lewatMinit` snapshot to R3, which
  design.md already used and R10 already referred to.
- P9 has no role table yet: any signed-in member could read the projector code until P10. Hadir is therefore not deployed before P10 (D36).

## Checks run by Claude Code (orchestrator)
- `legasi semak --lintas --kandidat .kiro/specs/hadir`: `LULUS (46 perenggan × 19 ciptaan disekat, 0 padanan istilah rahsia)`.

## Edited by Claude Code (orchestrator)
- `design.md` decision 3: the sentence "`requirements.md` should gain it in the settings list." became "`requirements.md` R3 lists it
  since P9-3." (Kiro pointed out the stale line after P9-3 and left it because the prompt said to change nothing else.)
- D36 in `docs/02-DECISIONS.md`, this log, P9-1 log, `kredit.tsv`. No product code.

## Prompt (P9-2)

```text
Task P9-2 (Rangka): the DESIGN and TASKS phases of the Kiro spec `hadir`. Read `.kiro/specs/hadir/requirements.md` (written in the previous phase; it is the source of truth) and `.kiro/specs/tempah/design.md` + `.kiro/specs/tempah/tasks.md` (format, and the decisions the first app already made — reuse them). Then write two files: `.kiro/specs/hadir/design.md` and `.kiro/specs/hadir/tasks.md`. No code in this session.

Facts about the repo to design against (read the files to confirm, and name real paths):
- `packages/teras` owns the shared libsql/Drizzle DB (`src/db/skema.ts`: organisasi, pengguna, ahli with peranan, tetapan, audit; `src/db/sambung.ts` `sambungDb`/`migrasiDb`; `src/db/ujian.ts`), `catatAudit`, settings service, `pastikanPeranan`, and time helpers in `src/waktu/`. Reuse; do not change their meaning.
- `packages/aplikasi` owns the sign-in glue (`/pelayan`, `/masuk`, `/akaun`, `/auth`) and `packages/ui` the shared shell (`KerangkaAplikasi`, `NavRangka`, `BarRangka`, `KeadaanRalat`, `Memuat`, `Jadual`, `lencana`, `@media print`). Hadir uses them as Tempah does.
- `apps/tempah` is the worked example: own tables + own Drizzle migrations with journal table `__drizzle_migrations_tempah`, settings in its own table `tetapan_tempah` validated by zod with defaults in `konfig.json` (`tetapan.*`), one permissions table in `src/domain/izin.ts` + `servis/akses.ts` `pastikanIzin` → `RalatAkses`, nav items in `konfig.json` `tetapan.navigasi`, `kerangka/PanelTiadaAkses.tsx`, `domain/csv.ts` (formula guard, RFC 4180, BOM, CRLF), `domain/qr.ts` (uqr, SVG path). Hadir mirrors the structure with journal `__drizzle_migrations_hadir` and table `tetapan_hadir`.
- NO COPIES between apps (the repo's duplicate guard rejects them). Where Hadir needs something Tempah already has (CSV writer, QR SVG, `PanelTiadaAkses`, the permission-check pattern), the design names a task that MOVES it to a shared package (`@rangka/teras` for pure logic, `@rangka/ui` for components) and points Tempah at it, before Hadir uses it.
- `apps/hadir` is created by `pnpm rangka baharu hadir --tajuk-ms Hadir --tajuk-en Hadir` (template `packages/penjana/templat/`).
- Tests: vitest; property tests use `fast-check` 4.10.2. Heavy DB properties use small `numRuns` (10–50).

The rotating code stays PLAIN (requirements say so): random digits from `node:crypto` `randomInt`, stored server-side per (sesi, window index); window index computed from server time and the sesi start with the rotation setting; accepted only for the current window or, if the grace setting allows, the window just before. Choose and explain: when a window's code is created (lazily on first read inside a write transaction is fine) and how two concurrent readers of a new window get the same code (unique index + insert-or-ignore + reread). Check-in is one atomic insert guarded by a unique index on (sesi, pengguna); a closed sesi and an expired code are refused before the insert. The projector endpoint is the only place the current code leaves the server.

design.md must contain: layout of `apps/hadir` (folders and files with one-line purposes); data model (tables, columns, indexes, CHECKs, statuses of a sesi; epoch-ms timestamps like teras); settings schema + defaults; module boundaries (pure domain with no DB and no clock reads: windows, code validity, expected list, counts, percentages; services with DB; routes/screens: sesi list, open sesi, projector page with polling, check-in page `/[locale]/o/[slug]/hadir/<sesi>` reachable from a QR, my attendance, report); the check-in algorithm; error keys (`ralat.hadir.*`); and a section titled exactly `## Correctness properties`: numbered properties P1…Pn, each written as "For all …, …", each naming the requirement(s) it validates and the fast-check generators it needs. At minimum: (a) a code from a window older than the allowed grace is never accepted, for any rotation/grace settings and any clock time; (b) the code of the current window is always accepted while the sesi is open; (c) for any sequence (including concurrent) of check-ins, there is at most one kehadiran row per (sesi, pengguna) and the count equals the number of distinct present people; (d) a closed or not-yet-open sesi accepts no check-in; (e) every generated code has exactly the configured length and only digits, and window indices are monotone in time; (f) the wrong-code limit always stops further attempts once reached; (g) the percentage is within 0–100 and equals present-expected / expected (people outside the expected list never raise it above 100); (h) organisation isolation: an operation in org A never reads or changes org B data; (i) the current code never appears in audit rows.

tasks.md: same checkbox style as the Tempah tasks, each task with `_Requirements: R…_` and, where it implements a property, `_Properties: P…_`. Group by build phase. Phase P9 (core): generate the app and wire the workspace; moves to shared packages that Hadir needs in P9; Hadir tables + migrations + test DB helper; settings schema + defaults + storage; pure domain modules; sesi service (open/close) and code service; check-in service with audit; fictional seed data for the existing demo organisation `sk-cempaka-biru` (a few sesi, an expected list, some check-ins; fictional names only); property tests (one file per property group, shared generators); projector page + check-in page + sesi list with sign-in (the glue already exists, so sign-in is in P9 for Hadir). Then P10 (roles table, phone layout, settings screen, nav, e2e WebKit iPhone 13) and P11 (report %, CSV, empty/error states, polish) tasks unchecked. Each task is one small commit (< 1 500 added lines).

Keep design.md focused (aim for 150–250 lines). List the files you wrote and any decision you think the owner should know.
```

## Prompt (P9-3)

```text
Task P9-3 (Rangka): two small consistency edits to the `hadir` spec you wrote in P9-1 and P9-2. No code.

1. `.kiro/specs/hadir/requirements.md` R3: R10 refers to "R3: manual-mark days" but R3's settings list leaves it out. Add it to the R3 list (the number of days after a sesi closes during which a staf or pentadbir may still mark someone manually, R10), add it to the validation sentence (a whole number ≥ 0), and add `lewatMinit` (the late threshold) to the values copied onto the sesi when it opens, as design.md already does. Change nothing else in requirements.md.
2. `.kiro/specs/hadir/tasks.md`: the orchestrator decides technical questions on this project and the owner is not asked them (same rule as Tempah, decision D17). Replace the sentence "Tasks 2 to 5 edit `apps/tempah`: ask the owner before starting them (design decision 7)." with "Tasks 2 to 5 edit `apps/tempah`; the moves are recorded as decision D36 in `docs/02-DECISIONS.md` (design decision 7)." In task 22, replace "Ask the owner before changing `deploy/` or the `Dockerfile`." with "Done in build phase P12 (deploy), together with Tempah's deploy task 13." In task 36, drop the part about adding `hariTandaManual` to requirements.md (done now). Also update design.md's "Decisions the owner should know" only where it says the owner must approve these moves or the deploy task, with the same wording. Change nothing else.

List the lines you changed.
```

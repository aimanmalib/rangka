# P6-7 — Tempah task 10 (fictional seed) and properties P1, P8, P10, P12 — P10 found a real concurrency bug

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T13:27:13Z → 2026-11-17T14:06:06Z
- **Credits:** **28.70** (`/usage` kiroween-26: 156.42 → 185.12 of 4000).
- **Kiro features used:** spec-driven tasks (10 and 11 ticked by Kiro), property-based tests from the design's Correctness properties
  (P1 model-based sequences of create/approve/reject/cancel against an in-test interval model, P8 organisation isolation, P10 concurrent
  bookings on two connections to one file DB, P12 settings/zone changes never alter stored tempahan), custom agent `rangka`, agent hooks,
  allow-listed shell (vitest, typecheck, lint, semak-i18n).
- **Files written by Kiro:** `apps/tempah/benih.json`, `src/benih/{benih,jalan,benih.test}.ts`, `src/servis/{tempahan.model,isolasi,serentak,tetapan}.property.test.ts`,
  `src/servis/libsqlKunci.test.ts` (written as `nyahpepijat.test.ts`), `src/db/sedia.ts`, `packages/teras/src/db/{kunciTulis,kunciTulis.test}.ts`,
  `packages/teras/src/db/sambung.ts`, `packages/teras/src/pelayan.ts`, `.kiro/specs/tempah/tasks.md`.

## The bug P10 found (Kiro's report, quoted in short)
- Counterexample: slot 10 min, max 10 min, days ahead 0, approval off, two identical one-slot requests on two connections to one file.
  The first run returned one `ok` and six `ralat.tempah.sibuk` instead of `bertindih`; after that every write on the file failed with `SQLITE_BUSY`.
- Causes: (1) `PRAGMA busy_timeout` reached only one connection of libsql 0.18's pool; (2) two connections in one Node process cannot wait
  for each other (synchronous driver), and a connection that got `SQLITE_BUSY` keeps a lock after its next statement.
- Fix: teras `sambungDb` passes the timeout to `createClient({ timeout })` (`masaTungguSibukMsLalai`), and queues `db.transaction()` per
  file inside the process (`kunciTulis.ts`). The atomic `INSERT … WHERE NOT EXISTS` was correct and unchanged. Laman uses `sambungDb` too;
  its tests pass. Recorded as D18. `libsqlKunci.test.ts` pins the driver behaviour so a libsql upgrade that changes it is noticed.

## Seed (task 10)
- 6 invented sumber across the 4 default types (two labs, a hall, a meeting room, an art room, a projector set) and 12 tempahan on the
  n-th open day after `sekarang` (never calendar dates), all four statuses, all created through the services; idempotent.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- `selepas-tulis apps/tempah/src/servis/isolasi.property.test.ts [kait] vitest apps/tempah: OK` (13:37:39Z);
  `selepas-tulis apps/tempah/src/db/sedia.ts [kait] vitest apps/tempah: problems` while the fix was in progress (13:46:57Z), then OK.

## Edited by Claude Code (orchestrator)
- Renamed `nyahpepijat.test.ts` → `libsqlKunci.test.ts` (Kiro cannot rename; it asked for this). Root `package.json` `seed` now runs the
  teras seed then the Tempah seed.

## Checks run by Claude Code (orchestrator)
- `vitest --project @rangka/tempah --project @rangka/teras --project laman`: 46 files, 422 tests passed. typecheck, lint clean; `pagar semak` LULUS.

## Prompt

```text
Task P6-7 (Rangka): implement task 10 of `.kiro/specs/tempah/tasks.md` (fictional seed data) and the remaining P6 property tests from task 11: P1, P8, P10, P12. Read `.kiro/specs/tempah/requirements.md` and `design.md` first. Tasks 1–9 are done: reuse `src/servis/*`, `src/domain/*`, `src/tetapan/*`, `src/db/*`, `src/ujian/penjana.ts` and `src/ujian/fixture.ts`; never duplicate their logic (the repo fails on 10+ identical lines in two places).

- Task 10: `apps/tempah/benih.json` + `src/benih/benih.ts` (`semaiTempah(db, data, sekarang)`, idempotent, validated by a zod schema) + `src/benih/jalan.ts` (CLI; same DB URL rules as `packages/teras/src/benih/jalan.ts`: `RANGKA_DB_URL` or `file:<repo>/state/rangka.db`; runs the Tempah migrations; fails with a clear message when the organisation or its users are missing — the teras seed must run first). Seed the existing teras demo organisation `sk-cempaka-biru` (see `packages/teras/benih.json`): 5–6 sumber of several types with invented names in both languages (for example a science lab, a hall, a meeting room, a computer room, a projector set), and tempahan on the next few local days in all four statuses, created THROUGH the services with an injected `sekarang` (dates are relative to `sekarang`, never fixed calendar dates). Titles are invented class or meeting names; no real people, no real schools. Tests `src/benih/benih.test.ts`: a second run adds nothing; seeded tempahan contain no blocking overlap; every sumber type exists in the settings; the seed refuses a missing organisation with the clear message. The root `package.json` `seed` script will be changed by the orchestrator to run teras then Tempah — do not edit root files.
- Property tests (fast-check, shared generators, each file starts with a comment naming the property and requirements):
  - `src/servis/tempahan.model.property.test.ts` — P1 with `fc.commands` (or an equivalent sequence of arbitrary create/approve/reject/cancel operations) against a simple in-test reference model of intervals: after every step no two blocking tempahan of one sumber overlap, and the service accepts an operation iff the model does.
  - `src/servis/isolasi.property.test.ts` — P8: two organisations; any service call made as A never reads or changes B's rows (compare B's rows before/after) and B's ids behave as `tidakDijumpai` for A.
  - `src/servis/serentak.property.test.ts` — P10: a file database in a fresh temp folder (`mkdtemp`, removed in `afterAll`/`finally`), two separate connections, N in 2…8 simultaneous `buatTempahan` calls with pairwise overlapping ranges on one sumber → exactly one `ok`, the rest the conflict result, one blocking row. Few runs (e.g. 10) so it stays fast.
  - `src/servis/tetapan.property.test.ts` — P12: saving any valid settings or changing `zonMasa` never changes stored tempahan rows (`mula`, `tamat`, `status`).
  Keep DB-backed `numRuns` small (20–50) so each file runs in well under 30 s.
- Tick tasks 10 and 11 in `tasks.md` when their tests pass.

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s vitest run --project @rangka/tempah`, then `pnpm -s typecheck`, then `pnpm -s lint`, then `node scripts/semak-i18n.mjs`; fix until all pass. If a property finds a real bug, fix the code (not the property) and report the counterexample. List every file you created or changed.
```

# P6-6 — Tempah tasks 7–9: sumber service, atomic booking service, status changes, messages; properties P2, P5, P6, P9

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T12:44:18Z → 2026-11-17T13:23:53Z (host load average 25–35 during the session)
- **Credits:** **38.37** (`/usage` kiroween-26: 118.05 → 156.42 of 4000).
- **Kiro features used:** spec-driven tasks (`tasks.md` 7–9 ticked by Kiro), property-based tests from the design's Correctness properties
  (P2 back-to-back accepted, P5 blocking statuses, P6 every broken limit rejected with its rule key and the settings value, P9 legal status
  edges + one audit entry each), MCP `@rangka/keperluan_spec`, custom agent `rangka`, agent hooks (`postToolUse` now runs the app's
  vitest on every write to `apps/tempah/src`, `stop`), allow-listed shell (vitest, typecheck, lint, semak-i18n).
- **Files written by Kiro:** `apps/tempah/src/servis/{hasil,sumber,tempahan,tempahanBaca}.ts` + tests `{sumber,tempahan,status,tempahanBaca}.test.ts`,
  property tests `{tempahan,status}.property.test.ts`, `src/domain/hari.ts` + test, `src/ujian/{servis,dasarTempahan}.ts`,
  `mesej/{ms,en}.json` (`ralat.tempah.*`, `status.*`, `tempah.*`), `.kiro/specs/tempah/tasks.md` (7–9 ticked).

## What Kiro reported
- 176 tests in 17 files, typecheck, lint and `semak-i18n` pass. "No property test found a real bug"; the failures it fixed were in its
  own generators (a shifted range in P5 ran past opening hours; a unit test used a range longer than the maximum).
- Two of its runs hit timeouts on the loaded host (387 s against 41 s for the same suite); property runs now share one migrated database
  and give each run its own organisation (a fresh database per run cost about 0.4 s).
- Decisions where the spec was silent: `ubahStatus` has a minimal role check until `izin.ts` (P7) — pentadbir any edge, staf only cancels
  their own; approving/rejecting a started tempahan returns `status.tidakSah`; (de)activating a sumber writes its own audit action.
- Open: the `NOT EXISTS` clause inside `ubahStatus` is unreachable on legal edges (kept per design); `tajuk`/`catatan`/`sebab` length
  caps belong to the P7 server actions.
- Three tool calls were refused (two chained shell commands and one write with a wrong parameter name, retried).

## Hooks — what they printed (quoted from `KAIT_LOG`)
- `selepas-tulis apps/tempah/src/servis/sumber.test.ts [kait] vitest apps/tempah: OK` (12:53:33Z and later writes).
- 52 hook runs reported `problems` while files were half written; 22 reported OK.

## Checks run by Claude Code (orchestrator)
- `vitest --project @rangka/tempah`: 17 files, 176 tests passed (51.6 s). `pnpm -s typecheck`, `pnpm -s lint` clean; `semak-i18n`
  0 problems; `pagar semak` LULUS. Nothing edited by Claude in this session's files.

## Prompt

```text
Task P6-6 (Rangka): implement tasks 7, 8 and 9 of `.kiro/specs/tempah/tasks.md`, plus the property tests for the services they create: P2, P5, P6 and P9 (files named in task 11: `src/servis/tempahan.property.test.ts` for P2/P5/P6, `src/servis/status.property.test.ts` for P9). Read `.kiro/specs/tempah/requirements.md` and `design.md` first (source of truth). Tasks 1–6 are done: reuse `src/db/*`, `src/domain/*`, `src/tetapan/*`, `src/servis/tetapan.ts`, `src/ujian/penjana.ts` and `src/ujian/fixture.ts` — do not duplicate their logic.

- Task 7: `src/servis/sumber.ts` — `senaraiSumber`, `ciptaSumber`, `kemaskiniSumber` (rename in ms + en, type must exist in the organisation's Tempah settings, capacity, active flag), each scoped to the organisation and each writing a teras audit entry; no hard delete. Unit tests.
- Task 8: `src/servis/tempahan.ts` — `buatTempahan` exactly as the design's "Atomic booking algorithm": role check with teras `pastikanPeranan` (pentadbir or staf), sumber lookup in the same organisation (other org or inactive → `tidakDijumpai`), pure checks from `src/domain/had.ts` with the current instant passed in (`sekarang` parameter, never `Date.now()` inside), then ONE write transaction with `INSERT … SELECT … WHERE NOT EXISTS (blocking overlap)` and the audit row; the trigger error `ralat.tempah.bertindih` is also mapped to the conflict result; SQLITE_BUSY → `sibuk`. Also `ubahStatus` (legal edges from `src/domain/status.ts`, conditional `UPDATE … WHERE status = old`, audit with old and new status), `senaraiTempahanHari` (an organisation, a local date via `zonMasa`, optional sumber/type filter) and `senaraiTempahanSaya`. Return values are discriminated unions `{ ok: true, … } | { ok: false, ralat: "<ralat.tempah.* key>", param? }` as in the design. Unit tests for each error path.
- Property tests: P2 (back-to-back accepted), P5 (non-blocking statuses never block; blocking ones always do), P6 (each broken limit → `ok:false`, no row written, error key of that rule, `param.had` equals the settings value), P9 (only legal status edges succeed, each success adds exactly one audit entry with old and new status, past tempahan never change). Use `dbUjianTempah()` per property run (or per test with cleanup) and the shared generators. Keep `numRuns` small enough that each file runs in under ~20 s (for example 30–60 for DB-backed properties).
- Task 9: every `ralat.tempah.*`, `tempah.*` and `status.*` key the design and these services use, in `apps/tempah/mesej/ms.json` (BM) and `mesej/en.json` (English), identical keys.
- Tick tasks 7, 8 and 9 in `tasks.md` when their tests pass.

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s vitest run --project @rangka/tempah`, then `pnpm -s typecheck`, then `pnpm -s lint`, then `node scripts/semak-i18n.mjs`; fix until all pass. If a property test finds a real bug, fix the code (not the property) and report the counterexample. List every file you created or changed.
```

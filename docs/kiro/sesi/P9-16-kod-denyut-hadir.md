# P9-16 — Hadir task 11: code service and projector payload

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T22:54:27Z → 2026-11-18T23:13:31Z (rc 0, background run)
- **Kiro session:** `~/.kiro/sessions/cli/89fd11bb-cb2d-4f45-ae54-12d2ba0fa2c4` (`scripts/kiro-sesi.sh "Task P9-16"` before `/usage`)
- **Credits:** **9.60** (`/usage` kiroween-26: 554.72 → 564.32 of 4000)
- **Kiro features used:** custom agent `rangka`; spec-driven task (`.kiro/specs/hadir/tasks.md` task 11; design sections "Data model",
  "Time (R4)", "The rotating code (R6)" with the three layers for concurrent readers, "Module boundaries", "Error keys", properties
  P4 and P5 as context); agent hook `postToolUse` on every write (vitest of the touched package); allow-listed shell
  (`pnpm -s vitest run …`, `pnpm -s typecheck`, `pnpm -s lint`). `biome check --write` was refused by the non-interactive permission
  gate, so Kiro fixed import order and formatting by file edits.
- **Prompt (summary; full text in the session transcript):** "Task P9-16": write `servis/kod.ts` with `pastikanKod(tx, sesi, n, acak?)`
  — the one place a `kod_tetingkap` row is created (select, draw with `janaKod` excluding the stored codes of `n−1` and `n+1`,
  `INSERT … ON CONFLICT DO NOTHING`, re-select, return the STORED kod) — and a read-only `bacaKod` (layer 1); write
  `servis/denyut.ts` `bacaDenyut` (membership check, `tidakDijumpai` for unknown and other-organisation ids, `binaDenyut` from the
  sesi snapshot, `saatDenyut` from the organisation settings, layer 1 read then a write transaction that re-reads the sesi before
  drawing, not started = no write, expired = lazy close through `tutupLuputSatu`, closed payload with the final count and no `kod`
  field); example tests for both; no property tests (P5 = task 17).
- **Files written by Kiro:** new `apps/hadir/src/servis/kod.ts` (100 lines), `denyut.ts` (133), `kod.test.ts` (11 tests),
  `denyut.test.ts` (12 tests); task 11 ticked in `.kiro/specs/hadir/tasks.md`.
- **Kiro's interpretations (its report):**
  1. `pastikanKod` takes a fifth parameter `sekarang?` for the NOT NULL `dicipta_pada` stamp (defaults to the window start; no clock
     read in the service). `bacaDenyut` passes the request time.
  2. Guards throw (caller bugs): `RangeError` for a negative or non-integer `n`, `Error` when the stored status is not `dibuka`. The
     effective state (length, not started) is decided by the caller inside its transaction.
  3. `saatDenyut` is read in the service with `bacaTetapanHadir` (it is an organisation setting, not copied onto the sesi), so a
     caller cannot change the polling interval; `saat_putaran` comes from the sesi row.
  4. Not started returns `{ keadaan: "ditutup", sebab: "belumMula", kiraan }` (as `binaDenyut` does), no `kod` field, no write.
  5. The request that lazily closes an expired sesi answers `sebab: "tamat"`; a later request reads the stored `ditutup` row, which
     `keadaanBerkesan` reports as `manual` (the audit tells them apart). The projector screen (task 20) shows one "closed" text and
     does not depend on `sebab`.
  6. The service payload type drops the domain marker `adaKod`; a test checks it is absent.
  7. Layer 3 test: the db is wrapped in a `Proxy` whose first select reports a miss although a row exists, so the insert loses to
     the primary key and the stored kod (not the local draw) is returned.
  8. The non-member test covers a member of another organisation and a user in no organisation.
  9. The "kod never in audit or result" test uses an 8-digit code, so a substring match cannot be a false hit on ids or times.
- **Kiro's own checks:** typecheck pass; `src/servis` 81/81 (6 files); a full Hadir run had timeouts in two older property tests
  (`fixture.test.ts`, `servis.test.ts`) under host load, green when rerun alone. `pnpm -s lint` reported 9 errors, all in an
  untracked local Lighthouse output folder under `state/` (git-ignored, not in the repository); Kiro could not run `biome --write`.
- **Edited by Claude Code (orchestrator):** no code. Wrote the prompt, this log, the `kredit.tsv` line and D47; read both services
  against the design before the checks.

## Checks run by Claude Code (orchestrator), Node 22
- `pnpm -s typecheck` rc 0; `biome check apps/hadir/src packages/teras/src`: 104 files, no fixes.
- vitest `@rangka/hadir`: 21 files, 267/267 (one run, no timeouts).
- `pagar semak` LULUS.
- `legasi semak --lintas` LULUS on the four new files (0 blocked paragraphs, 0 secret-term matches).

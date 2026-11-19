# P9-17 — Hadir task 12: check-in service

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T23:31:07Z → 2026-11-18T23:43:48Z (rc 0, background run)
- **Kiro session:** `~/.kiro/sessions/cli/cfc93686-d8d7-4b0b-90b5-51b95144f1b1` (`scripts/kiro-sesi.sh "Task P9-17"`)
- **Credits:** **12.99** (`/usage` kiroween-26: 564.32 → 577.31 of 4000)
- **Kiro features used:** custom agent `rangka`; spec-driven task (`.kiro/specs/hadir/tasks.md` task 12; design sections "Data model",
  "Time (R4)", "The rotating code (R6)", "Check-in algorithm (R7, R8)", "Module boundaries", "Error keys", properties P1, P2, P6–P9,
  P12, P14 and owner decision 5 as context); agent hook `postToolUse` on every write (vitest of the touched package); allow-listed
  shell (`pnpm -s vitest run …`, `pnpm -s typecheck`, `pnpm -s lint`). `biome check` was refused by the non-interactive
  permission gate, so Kiro fixed import order and wrapping by file edits.
- **Prompt (summary; full text in the session transcript):** "Task P9-17": write `servis/daftarMasuk.ts` `daftarMasuk(db, { organisasiId,
  aktorId, sesiId, kod, sekarang, acak? })` following the seven design steps in one write transaction (expected failures returned so
  the counter and a lazy close commit; only `RalatAkses` throws), reusing the domain (`bentukKodSah`, `padanKod`, `indeksTetingkap`,
  `tetingkapDiterima`, `keputusanCubaan`, `langkahCubaan`, `statusKehadiran`) and services (`pastikanKod`, `bacaKod`,
  `tutupLuputSatu`); window `n−1` read only, never created; busy → `ralat.hadir.sibuk`; no kod or typed value in audit, error or
  log; example tests for every refusal, grace, lockout (a correct kod refused inside it without reading the code source), tenancy,
  access, busy mapping and audit hygiene; no property tests (tasks 15–17); runner adapter only if small.
- **Files written by Kiro:** new `apps/hadir/src/servis/daftarMasuk.ts` (221 lines), `daftarMasuk.test.ts` (11 tests),
  `daftarMasukKunci.test.ts` (11 tests), `apps/hadir/src/ujian/bantuDaftar.ts` (shared test helpers: limits set in the test,
  8-digit codes, fixed `acak`, an `acak` that throws, `taruhKod`); task 12 ticked in `.kiro/specs/hadir/tasks.md`.
- **Kiro's interpretations (its report):**
  1. The attempt that reaches `had_salah` is answered `kodSalah` (as `langkahCubaan` and `ujian/model.ts` say); it writes the one
     `hadir.kunci` audit entry and the next attempt gets `terkunci`.
  2. A wrong-shape value is counted as wrong without creating or reading any code (no pointless write).
  3. Window `n−1` is only read with `bacaKod`; all accepted windows are compared without stopping at the first hit, so the time
     does not reveal which window matched.
  4. An ended lockout is not a separate write: `keputusanCubaan` gives `bil = 0`, and the next counter upsert or the counter
     delete after success persists it.
  5. `hadir.kunci` audit: `sasaran` `sesi:<id>`, `butiran` `{ bil, saatKunci }`.
  6. A non-string `kod` at runtime is treated as an empty, wrong-shape value.
  7. The result type is `HasilDaftarMasuk`; the runner's `HasilDaftar` in `ujian/jenis.ts` is unchanged.
  8. The busy test stubs `db.transaction` to reject (as Tempah's test does); real contention is task 17.
  9. Runner adapter not added: `PelaksanaHadir` also needs `tandaManual` (P10); left for task 16.
- **Kiro's own checks:** typecheck pass; vitest Hadir 290/290 (one earlier run had a 5 s timeout in the older
  `fixture.test.ts` property test under host load, green on rerun). `pnpm -s lint` errors only in the untracked local
  Lighthouse output under `state/` (git-ignored).
- **Edited by Claude Code (orchestrator):** no code. Wrote the prompt, this log, the `kredit.tsv` line and D48; read the service
  against the design before the checks.

## Checks run by Claude Code (orchestrator), Node 22
- `pnpm -s typecheck` rc 0; `biome check apps/hadir/src`: 64 files, no fixes.
- vitest `@rangka/hadir`: 23 files, 290/290 (one run, no timeouts).
- Sabotage check (temporary edit, restored): skipping step 3 (already marked) and step 4 (lockout) → 3 tests fail in the two new
  files (already-marked, lockout refuses a correct kod, try again after the lockout); restored file → green.
- `pagar semak` LULUS.
- `legasi semak --lintas` LULUS on the four new files (0 blocked paragraphs, 0 secret-term matches).

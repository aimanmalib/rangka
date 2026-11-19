# P9-22 — Hadir task 16: property tests, service group

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Session (UTC):** 2026-11-19T01:52:56Z → 03:02:26Z (rc 0; host load average 10–64 during the run)
- **Kiro session:** `~/.kiro/sessions/cli/b09fac57-6549-4db3-a20f-643fb2f5a624` (`scripts/kiro-sesi.sh "Task P9-22"`)
- **Credits:** **38.59** (`/usage` kiroween-26: 609.36 → 647.95 of 4000)
- **Kiro features used:** custom agent `rangka`; spec-driven task (`.kiro/specs/hadir/tasks.md` task 16; design "Correctness
  properties" P1, P2, P6, P8, P9, P11, P12, P13, P14; requirements R1, R2, R3, R5, R6, R7, R8); steering files as resources; agent
  hook `postToolUse` (vitest of the package on each source write); allow-listed shell (`pnpm -s vitest run …`, `pnpm -s typecheck`,
  `pnpm -s lint`).
- **Prompt (summary; full text in the transcript):** "Task P9-22": first write the real `PelaksanaHadir` over the services
  (`ujian/pelaksanaDb.ts`; `tandaManual` throws until task 25; `PilihanOperasi.jenis?` so these tests draw only `daftar`, `tutup`,
  `majuMasa`) and a step-by-step check against `ModelHadir`; then the task 16 files: P1/P2 through `daftarMasuk` including the case
  with no stored row for window n−1, P6, P8, P9 (the code source must never be read during a lockout), P11 (B's six Hadir tables
  byte-identical), P12 (no stored kod in any audit row, substrings for 8+ digits), P13 service half, P14. Fresh DB per run,
  `numRuns` 10–50, no default numbers asserted, no clock read, no `Math.random`; report a counterexample instead of weakening.
- **Files written by Kiro:** `apps/hadir/src/ujian/{pelaksanaDb,pelaksanaDb.test,penjanaDb,bantuProperti}.ts`;
  `apps/hadir/src/ujian/penjana.ts` (`PilihanOperasi.jenis?`, default all four kinds);
  `apps/hadir/src/servis/{daftarMasuk,daftarMasukUrutan,daftarMasukKunci,isolasi,audit,tetapan,jangkaan}.property.test.ts`;
  task 16 ticked. No service file changed.
- **Kiro's interpretations (its report):** `bacaTetapanHadir` silently falls back to defaults when stored settings lie outside the
  `konfig.json` bounds, so `arbSetelanDb` clamps generated settings into the config bounds and `pelaksanaDb.buka` throws if a
  copied value does not read back (no default value asserted). P1/P2 store each window's code before the first attempt (its first
  draft read the forbidden code source — a test bug, not a service bug). "No row for n−1": sesi B gets its first call in window n,
  so the grace kod matches nothing; sesi A (n−1 shown first) is the control. P9 forbids the random source (`acakTerlarang`) during
  the lockout. P12 uses 8+ digit codes and limits ≤ 3 so lockouts happen. P14: a removed member and a never-member are both refused
  with `RalatAkses`. P11 includes a settings save by A and checks A's sesi list never shows B's sesi; `audit` is also snapshotted.
  Model and real services agreed on every step of 20 generated runs.
- **Kiro tool denials:** `pnpm -s exec biome check` / `biome format` are not on the agent's allow-list (denied); Kiro formatted by
  hand. `pnpm -s lint` fails only on untracked Lighthouse output under `state/lh/out/` (not repo files).
- **Timeouts under load (Kiro's report):** with import times of 500–2 150 s, four existing `ujian` tests hit the 5 s default and the
  P6, P11 and P13 files once hit 120 s; all green on rerun.
- **Edited by Claude Code (orchestrator):** none in product or test code. Wrote the prompt, this log, the `kredit.tsv` line and D52.

## Checks run by Claude Code (orchestrator), Node 22
- vitest `apps/hadir/src/servis` + `ujian` + `tetapan`: 20 files, 184/184 (136 s, load average ~10).
- `pnpm -s typecheck` rc 0. `biome check apps/hadir/src`: 84 files, clean. `pagar semak` LULUS. `legasi semak --lintas --kandidat`
  on all 13 new or changed files: LULUS.
- Sabotage (temporary edits to the services, each restored with `git checkout`): lockout check removed from `daftarMasuk` →
  `daftarMasukKunci` (P9) red; `tutupSesi` keeps the stored codes → `daftarMasuk.property` (P8) 1 red of 4; the kod added to the
  check-in audit `butiran` → `audit` (P12) red; every check-in `dijangka = true` → `jangkaan` (P14) red; sesi lookup without the
  organisation filter → `isolasi` (P11) red. Script: `state/p9/sabotaj-P922.sh` (not committed).

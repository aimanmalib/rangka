# P9-43 — Hadir task 27, part A: settings form data layer and shared form helpers

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-20T01:53:23Z → 02:06:10Z, rc 0 (host load average 5–90 during the run)
- **Kiro session:** `~/.kiro/sessions/cli/db1879d5-99ec-4729-8af9-f30447876c44` (`scripts/kiro-sesi.sh "Task P9-43"`)
- **Credits:** **17.58** (`/usage` kiroween-26: 940.20 → 957.78 of 4000)
- **Kiro features used:** spec-driven work against `.kiro/specs/hadir/tasks.md` task 27 (not ticked yet — part B), custom agent `rangka`
  with steering files as resources; agent hook `postToolUse` on each source write (its vitest step started one Tempah suite per write;
  34 of them were still running 25 min after Kiro finished and the orchestrator stopped them by PID).
- **Prompt (summary; full text in the session transcript):** "Task P9-43 — Hadir task 27, part A of 2": (A) MOVE the app-neutral pieces
  of Tempah's settings form (error types, strict number and checkbox readers, body reader, `slugKunci`, `turunSemuaKunci`, `petaRalat`,
  `ralatMedan`, `paramRalat`) to `@rangka/teras` with their tests, no re-export shims; (B) a pure Hadir form reader; (C) a form service that
  checks `urusTetapan` before reading the body and calls the existing `simpanTetapanHadir`; (D) messages for the errors and the part-B
  screen in both languages; (E) tests that read bounds from config, never default numbers.
- **Files written by Kiro:** `packages/teras/src/{borang.ts,borang.test.ts,index.ts}`; `apps/tempah/src/domain/borangTetapan{,.test,.property.test}.ts`,
  `apps/tempah/src/komponen/{BorangPeraturan,BorangSumber}.tsx`, `apps/tempah/src/servis/{tetapan,tetapanBorang}.ts` (imports only);
  `apps/hadir/src/domain/borangTetapan{,.test}.ts`, `apps/hadir/src/servis/tetapanBorang{,.test}.ts`, `apps/hadir/src/tetapan/skema.ts`
  (three limit keys), `apps/hadir/src/konfig.ts` + `konfig.json` (`tetapan.borang.panjangLabelJenisMaks`, `bilJenisMaks`),
  `apps/hadir/mesej/{ms,en}.json` (`ralat.hadir.tetapan.{jenisBanyak,labelPanjang,labelKosong}`, `jenisDiguna` now names `{label}`,
  `hadir.tetapan.*` for the screen).
- **Kiro's choices (its report):** the two fast-check property tests of `nomborKetat`/`turunSemuaKunci` stay in Tempah (teras has no
  fast-check dependency) and import from teras; where a form-limit error covers a field the schema's generic error for it is dropped
  (an empty label shows `labelKosong`, not also `jenis`); an unknown role errors at `peranJangkaan.<i>` (schema path) — part B shows
  `peranJangkaan` and `peranJangkaan.*` together; `bacaTetapanHadirUntukSkrin` throws `RalatAkses` before any read.
- **Edited by Claude Code (orchestrator):** Kiro cannot delete files and blanked them instead; the orchestrator ran
  `git rm apps/tempah/src/komponen/ralatBorang.ts apps/tempah/src/komponen/ralatBorang.test.ts` (moved to teras) and removed a stray empty
  `apps/tempah/src/domain/borangTetapan.head.tmp`. No product code edited. Wrote the prompt, this log, D65 and the `kredit.tsv` line.

## Checks run by Claude Code (orchestrator), Node 22.23.5
- `tsc --noEmit`: apps/hadir rc 0, apps/tempah rc 0, packages/teras rc 0; `biome check` on the 19 changed files: clean;
  `node scripts/semak-i18n.mjs`: 5 pairs, 0 problems.
- vitest (13 files: teras `borang.test.ts`; Tempah `borangTetapan*`, `servis/tetapan*`; Hadir `borangTetapan.test.ts`,
  `servis/tetapanBorang.test.ts`, `servis/tetapan*`, `mesej.test.ts`, `konfig.test.ts`): **217/217**.
- Sabotage: the role check removed from `simpanTetapanHadirDariBorang` → `tetapanBorang.test.ts` red (1 failed: "a role without access
  learns nothing from field errors either"); restored → green.
- `legasi semak --lintas --kandidat` on every new Hadir file: `state/kiro/P9-43-legasi.txt`.

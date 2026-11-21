# P11b-9 + P11b-10 — Demo spec tasks 8–9: expiry sweep and the reset script (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Runs (UTC):** P11b-9 2026-11-20T23:45:59Z → 23:56:21Z, rc 0 (background run); P11b-10 2026-11-21T00:15:30Z → 00:16:42Z, rc 0.
- **Kiro sessions:** `~/.kiro/sessions/cli/9d4dff2e-c7db-43d7-8d56-929b5c345995` (`scripts/kiro-sesi.sh "Task P11b-9"`),
  `~/.kiro/sessions/cli/1279cdf7-d2e6-481c-a4d0-50f658d0ee9d` (`"Task P11b-10"`).
- **Credits:** **18.12** for the two sessions (`/usage` kiroween-26: 1250.58 before → 1268.70 after, of 4000).
- **Kiro features used:** spec-driven tasks (tasks 8–9 of `.kiro/specs/demo/tasks.md` ticked by Kiro), custom agent `rangka` with
  its steering, agent hooks `postToolUse` (typecheck, i18n, vitest of the touched package) + `stop`. Shell calls of the agent are
  refused in non-interactive mode; the orchestrator ran every check below.
- **Prompts (summary; full text in the transcripts):**
  - P11b-9: tasks 8 and 9 only. (8) `bersihLuput` (expired demo tenants of one app; app `padam` first because the Hadir 0002 trigger
    exemption needs the marker, then demo users, then the organisation; one `demo.tamat` audit under the template, only when
    something was removed) and `bersihSemua` (all demo tenants of the registered apps + all `demo_had` rows; tenants of an
    unregistered app are left and counted); tests first: D4 property (mixes of two apps, a non-demo slug with the demo prefix, the
    template, random clock), D10 audit contents, app tests on the real templates. (9) `setSemulaDemo` in teras with the seeds
    injected, `scripts/demo-set-semula.ts` wiring the teras, Tempah and Hadir seeds and parts, a scripts test that runs it twice on
    a temp DB, and the P12 cron facts.
  - P11b-10: the orchestrator's run of the scripts test failed on equal-state; a diff of two runs showed only `tetapan` rows of the
    seeded organisations — the teras seed upserted `tetapan` with a new `dikemas_kini_pada` on every run. Fix: update only when the
    stored JSON text differs (`setWhere … IS NOT excluded.data`), keep the reset of changed settings; regression tests first.
- **Files written by Kiro:** `packages/teras/src/demo/{bersih,setSemula,semaiTeras}.ts`, `bersih.test.ts`,
  `bersih.property.test.ts`, `setSemula.test.ts`, `ujian/{bersihUjian,sapuanUjian,klonUjian,index}.ts`, `packages/teras/src/pelayan.ts`;
  `apps/tempah/src/demo/{semai.ts,bersih.test.ts}`, `apps/hadir/src/demo/{semai.ts,bersih.test.ts}`; `scripts/demo-set-semula.ts`,
  `scripts/demo-set-semula.test.mjs`; `packages/teras/src/benih/{benih.ts,benih.test.ts}` (P11b-10); `.kiro/specs/demo/tasks.md`.
- **Edited by Claude Code (orchestrator):** root `package.json` (script `demo:set-semula` = `tsx scripts/demo-set-semula.ts`, dev
  dependency `tsx` 4.23.15 — the same version as the packages; Kiro cannot write root files) and `pnpm-lock.yaml` (`pnpm install
  --offline`); `biome check --write` (formatting only); the two prompts, this log, `kredit.tsv`, D81, sabotage script
  `state/kiro/sabotaj-P11b10.sh` (not committed). No product or test file was edited by hand.
- **Kiro's interpretations (kept):** `bersihSemua` runs in ONE transaction for all parts plus `demo_had`, so a failure rolls back
  everything; it takes `sekarang` for a uniform signature but does not use it; a sweep of an app with no `demo_templat` row still
  deletes and skips the audit (only before the first seed); `demo.setSemula` audit per template with `bilTenan` of that app; for a
  `file:` URL the script requires the file to exist (a mistyped path would otherwise create an empty DB); the script imports
  `packages/*/src` and `apps/*/src` by relative path (the root has no workspace dependency); `semaiTerasPenuh` falls back to the same
  dev auth constant as `src/benih/jalan.ts` when `BETTER_AUTH_SECRET` is unset (the seed only hashes passwords with it).

## Facts for the P12 cron (from Kiro, verified by the orchestrator)
- Run from the repo root: `"$NODE22" node_modules/tsx/dist/cli.mjs scripts/demo-set-semula.ts` — cron has `PATH=/usr/bin:/bin`
  (Node 18), so Node 22 comes from an absolute path in an env var. Env: `RANGKA_DB_URL` (the file must exist),
  `RANGKA_MIGRASI_DIR`, `RANGKA_MIGRASI_TEMPAH_DIR`, `RANGKA_MIGRASI_HADIR_DIR` when not at repo paths; `BETTER_AUTH_SECRET` optional.
- stdout = `tenan dipadam: N` (+ `tenan tertinggal: M` when M > 0); errors = one `Ralat: …` line on stderr, exit 1.
- Verified: `env -i HOME=$HOME PATH=/usr/bin:/bin RANGKA_DB_URL=file:<tmp> NODE22=<node22>` → `tenan dipadam: 0`, rc 0;
  `pnpm demo:set-semula` rc 0; missing DB file → `Ralat: the database file does not exist`, rc 1; missing Hadir migrations
  folder → `Ralat: a migrations folder does not exist`, rc 1. Whether the runtime image carries `scripts/`, `src/` and `tsx` is a P12
  decision.

## Checks run by Claude Code (orchestrator), Node 22
- `tsc --noEmit` packages/teras, apps/tempah, apps/hadir: rc 0 each. `biome check .`: clean. `pagar semak`: LULUS.
  `legasi semak --lintas`: LULUS on `apps/hadir/src/demo/{bersih.test,semai}.ts`.
- vitest `src/demo`: teras **148/148**, Tempah **10/10**, Hadir **18/18**; teras `src/benih` **8/8**; scripts
  `demo-set-semula.test.mjs`: **2/3 → 3/3** after P11b-10 (equal state on two runs; counts only; non-zero exit on missing migrations).
- Diff of two script runs on one DB before P11b-10 (orchestrator, Python dump of every table except `audit` and `sqlite_*`): only
  the two seeded `tetapan` rows changed.
- Sabotage / regression controls (files restored and compared with `cmp`): `benih.ts` from HEAD → `benih.test.ts` **2/6 red**
  (assertion failures, not timeouts); S2 the sweep ignores the app filter → `src/demo/bersih*` **4/13 red**.
- `bash scripts/gerbang-ujian.sh` (Node 22, after the five commits of P11b-6…P11b-10): **rc 0** — lint, typecheck, vitest
  **2197/2197** (222 files), BM/EN keys.

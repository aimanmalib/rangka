# P9-9 — Hadir task 5: layout and shell glue moved to `@rangka/aplikasi`

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T17:25:58Z → 2026-11-18T17:37:38Z (rc 0, background run)
- **Kiro session:** `~/.kiro/sessions/cli/9a301a6a-c4bc-4b33-9a08-9a4a9fc00759` (`scripts/kiro-sesi.sh "Task P9-9"` before `/usage`)
- **Credits:** **2.98** (`/usage` kiroween-26: 456.04 → 459.02 of 4000)
- **Kiro features used:** spec-driven task (`.kiro/specs/hadir/tasks.md` task 5, ticked by Kiro), custom agent `rangka`; agent hook
  `postToolUse` on every write (vitest `packages/aplikasi` / `apps/tempah` after each file); allow-listed shell (`pnpm -s typecheck`,
  `pnpm -s vitest run packages/aplikasi`).
- **Prompt (summary; full text in the session transcript):** "Task P9-9 — Hadir spec task 5 only": move `keputusanLayout`
  (`KeputusanLayout`, `kepalaLaluan`, `pautanMasuk`, `keputusanLayout`) and its test to `packages/aplikasi/src/` and export them from the
  `next/*`-free `@rangka/aplikasi` entry; `BarRangkaTempah` becomes the server-safe `BarRangkaApp` in `@rangka/aplikasi/kulit` with the
  language toggle as a slot (`togol: ReactNode`); `NavRangkaTempah` becomes the client `NavRangkaApp` on a new entry
  `@rangka/aplikasi/kulit/nav`, with the i18n namespace (`ruang`), `Pautan` and `locales` as props and the current path from
  `next/navigation` through `laluanTanpaLokaliti`; Tempah keeps only a thin client wrapper for the nav (a server layout cannot pass the
  function `Pautan`); do not touch Hadir or `packages/ui`; leave deletions to the orchestrator; typecheck, vitest, tick task 5.
- **Files written by Kiro:** `packages/aplikasi/src/{keputusanLayout.ts,keputusanLayout.test.ts,index.ts}`,
  `packages/aplikasi/src/kulit/{BarRangkaApp.tsx,NavRangkaApp.tsx,index.ts}`, `packages/aplikasi/package.json`,
  `apps/tempah/src/proxy.ts`, `apps/tempah/src/app/[locale]/masuk/page.tsx`, `apps/tempah/src/app/[locale]/o/[slug]/layout.tsx`,
  `apps/tempah/src/kerangka/NavRangkaTempah.tsx`, `.kiro/specs/hadir/tasks.md`.
- **Kiro's own report:** typecheck passes for every package and app; `vitest run packages/aplikasi` 7 files, 62 tests; grep finds no
  import of the three old Tempah files; no unit test for `NavRangkaApp` (covered by Tempah's WebKit nav flow below).
- **Hook note:** the `postToolUse` runs of the Tempah suite overlapped on a loaded host (load average about 24); three property tests hit
  their 5 s / 60 s timeouts in the hook log (`state/kiro/P9-9-kait.log`). Timeouts only; the single clean run below passes.
- **Edited by Claude Code (orchestrator):** `git rm` of `apps/tempah/src/lib/keputusanLayout.ts`, `keputusanLayout.test.ts` and
  `apps/tempah/src/kerangka/BarRangkaTempah.tsx` (Kiro cannot delete files); `biome check --write` on four of Kiro's files (format and
  import/export order only). Wrote the prompt, D41, this log and the `kredit.tsv` line.

## Checks run by Claude Code (orchestrator), Node 22
- Moved code compared with `diff`: `keputusanLayout.ts` and its test are identical apart from the import lines.
- `pnpm -s typecheck` rc 0; `biome check apps packages` clean; `pagar semak` LULUS (no duplicate left behind).
- `vitest run --project @rangka/aplikasi --project @rangka/tempah` (one run): 61 files, 648/648.
- WebKit (`e2e/tempah-bar-geometri.py --db state/p6-demo.db --tarikh 2026-11-25`, dev server :3106): `--aliran staf` 12/12 (bottom nav,
  current item, left rail at 1440, BM + EN) and `--aliran qr` 15/15 (signed-out scan → sign-in → back to `?sumber=`, which goes through
  the proxy header and `pautanMasuk`). Test rows `e2e-*` removed by the script.

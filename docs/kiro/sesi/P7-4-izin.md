# P7-4 — Tempah task 16: the R10 permission matrix, enforced in every service, booker names by role

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T19:01:19Z → 2026-11-17T19:19:05Z, in two runs. The first run was cut at 19:11:13Z by the orchestrator's
  own 10-minute tool limit while Kiro was running the Tempah tests; the orchestrator resumed the same conversation with
  `--resume-id 30fee8f9-…` and a short "continue" prompt (quoted below). Both runs write to one transcript.
- **Kiro session:** `~/.kiro/sessions/cli/30fee8f9-e96f-49ba-a574-8318e6925051` (found with `scripts/kiro-sesi.sh "Task P7-4"` before `/usage`)
- **Credits:** **13.68** (`/usage` kiroween-26: 229.78 → 243.46 of 4000, both runs together)
- **Kiro features used:** spec-driven task (task 16 ticked by Kiro, property P13 from design.md), custom agent `rangka`, agent hooks
  (`agentSpawn` i18n check, `postToolUse` vitest after each code write — 8 hook lines, all OK), allow-listed shell. One
  `pnpm -s biome check --write` call was refused by the shell allow-list; Kiro fixed the formatting by editing instead.
- **Files written by Kiro:**
  - New: `apps/tempah/src/domain/izin.ts` (matrix, `boleh`, `bolehUbahStatus`, `kebenaran`), `apps/tempah/src/domain/izin.property.test.ts`
    (P13 against an oracle written from R10), `apps/tempah/src/servis/akses.ts` (`perananDiperlukan`, `pastikanIzin`),
    `apps/tempah/src/servis/izin.test.ts` (refusals for pengguna and non-members with rows and audit unchanged; staf/pentadbir edges; `penempah` key).
  - Changed: `apps/tempah/src/servis/{tempahan,tempahanBaca,sumber,tetapan}.ts`, `apps/tempah/src/domain/paparan.ts`,
    `apps/tempah/src/komponen/{GridSlot.tsx,gridSlot.module.css}`, `apps/tempah/src/app/[locale]/o/[slug]/page.tsx`,
    `apps/tempah/src/tetapan/skema.property.test.ts` (P11 timeout 60 s), `.kiro/specs/tempah/tasks.md`.
- **Edited by Claude Code (orchestrator):** this log, `kredit.tsv`, D22 in `docs/02-DECISIONS.md`. No product code.

## What Kiro reported
- `ubahStatus` now refuses before reading the row, so a pengguna or non-member never learns whether a tempahan id exists.
- `aktorId` is optional on the read functions so the seed keeps working; without it no names are read. The grid page always passes it.
- The no-title label `tempah.slot.ditempah` already existed; no new message keys.

## Checks run by Claude Code (orchestrator)
- `vitest --project @rangka/tempah`: 29 files, 265 passed. Typecheck, lint, `semak-i18n` (0 problems), `pagar semak` LULUS.
- `next dev` Tempah (3106) on the demo DB, WebKit through the real sign-in form, date 18 Nov: staf (iPhone 13, BM) and pentadbir (1440, BM)
  see 5 booker-name labels in the grid; pengguna (320 px EN and iPhone 13 EN) sees 0, title and status only. `scrollWidth == clientWidth`
  on all 8 shots (grid + account menu opened after scrolling). Screenshots `state/tangkap/P74-*`.
- Seen, not fixed here: the name and the "waiting" label use the same small style; rows 09:00/10:00 still look taller on phones (task 20).

## Prompt

```text
Task P7-4 (Rangka): implement task 16 of `.kiro/specs/tempah/tasks.md` — the Tempah permission matrix. Requirements R10 (the table in `.kiro/specs/tempah/requirements.md`), design.md property P13. Tasks 14 and 15 are done (session + org layout guard: `muatKonteksOrg` gives the organisation and the member's role). Do not start task 17 (booking flow), 18 or 19.

What to build in `apps/tempah`:
1. `src/domain/izin.ts` — pure, no DB, no clock. A closed list of actions (`TindakanTempah`): view the day grid, make a tempahan, cancel own tempahan, cancel any / approve / reject any tempahan, see the booker's name, edit sumber and Tempah settings, view the report. A single function `boleh(peranan, tindakan, { pemilik?: boolean }) → boolean` that reads ONE table (a `Readonly<Record<…>>` matrix mirroring the R10 table, roles from `@rangka/teras` `Peranan`), plus helpers the services and UI use (e.g. which status change a role may make on a tempahan it owns or not). Unknown role → false. Doc comment points at R10.
2. Every service entry point enforces it with `RalatAkses` from `@rangka/teras/pelayan` (look the role up with `perananAhli`; not a member → `RalatAkses`): `buatTempahan`, `ubahStatus` (pentadbir every edge; staf only cancelling their own; pengguna nothing), `ciptaSumber`, `kemaskiniSumber`, `simpanTetapanTempah`. Replace the hard-coded role arrays in those files with the matrix, so the rules live in one place. Keep behaviour that tests already pin unless R10 says otherwise. Read functions used by pages (`senaraiTempahanHari`, `senaraiSumber`, `senaraiTempahanSaya`) must refuse non-members too when given an `aktorId`; add the parameter without breaking the seed or existing callers (make the grid page pass the signed-in user).
3. Booker names (R10 row "See the booker's name", R7 conflict message): `senaraiTempahanHari` returns a `penempah` name (from the core user table) ONLY when the actor's role may see names, otherwise the field is absent — the server never sends names to a pengguna. The day grid page shows the name under the title for pentadbir and staf; for pengguna the title only, or the translated "booked" label if there is no title (that label may already exist). Texts in `apps/tempah/mesej/{ms,en}.json`, identical keys, BM natural.
4. UI: the grid page receives the role from `muatKonteksOrg`; compute a small `kebenaran` object from `izin.ts` on the server and pass booleans down, so later tasks (17–19) can hide controls. No new controls in this task.

Tests (vitest):
- `src/domain/izin.property.test.ts` — P13 with fast-check: `fc.constantFrom` over roles and actions and a boolean `pemilik`; `boleh` equals an independent expected table written in the test from R10 (do not import the matrix into the oracle). Plus unit examples for each R10 row.
- Service tests: for each service entry point, a pengguna (and a non-member) gets `RalatAkses` and nothing is written (row counts and audit unchanged); staf cannot cancel someone else's tempahan nor approve; pentadbir can. Use the existing fixtures in `src/ujian/fixture.ts`; never assert seed values or default setting numbers.
- `senaraiTempahanHari`: name present for pentadbir and staf, absent (the key not present) for pengguna.
Property tests that touch the DB keep `numRuns` small (10–50) and set an explicit test `timeout` (the host is loaded; `skema.property.test.ts` P11 times out at the 5 s default — give it a timeout too).

Rules: import from packages, never copy code between apps (duplicate-code gate). Keep every file under 300 lines (split the service file if it would pass that). Tokens only in CSS, no raw hex, no `backdrop-filter`/`filter: blur`. Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s vitest run --project @rangka/tempah`, `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`; fix until all pass. Tick task 16 in `tasks.md` when they pass. List every file you created or changed, and any file that is now unused (you cannot delete files).
```

## Resume prompt (second run)

```text
Continue Task P7-4 where you stopped (the previous run was cut off by the orchestrator's time limit while you were running the tempah vitest project). Finish the remaining steps: run pnpm -s vitest run --project @rangka/tempah, pnpm -s typecheck, pnpm -s lint, node scripts/semak-i18n.mjs (biome --write is not allowed; fix formatting by editing). Fix until all pass, tick task 16, then list every file you created or changed.
```

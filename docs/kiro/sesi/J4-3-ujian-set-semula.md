# J4-3 — Test update: the demo reset compares the re-seeded haunted-house bookings by content, and checks their dates

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-01T03:43:11Z → 03:50:30Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/0409a801-0bf6-4d87-a7db-0ffba113ad7e` (`scripts/kiro-sesi.sh "Task J4-3 — update one test"`).
- **Credits:** **2.63** metered in the session file (8 entries). `/usage`: kiroween-26 1692.42 → **1695.05**/4000.
- **Kiro features used:** custom agent `rangka`; allow-listed `vitest`; `postToolUse` hook on each write.
- **Why:** after J4-2 the haunted-house bookings are deleted and re-created at every reset, so the "equal tables the second time"
  check of `scripts/demo-set-semula.test.mjs` failed on their id and creation time.
- **Prompt (summary):** in `tebuk()` leave out `id`, `dicipta_pada`, `dikemas_kini_pada` of `tempahan`; after each of the two runs,
  assert exactly 2 bookings of `rumah-hantu-bukit-kabus` whose local date (zone read from `packages/teras/benih.json`) is not
  before today. Full prompt: `state/kiro/J4-3-prompt.txt` (git-ignored).
- **Files written by Kiro:** `scripts/demo-set-semula.test.mjs`.
- **Checks (Kiro):** `vitest run scripts/demo-set-semula.test.mjs apps/tempah/src/demo`: 7 files, 33 tests passed. Deviations it named:
  `tempahan` has no `tarikh` column, so it formats the UTC `mula` in the organisation's zone; a first try without an organisation
  filter failed ("expected 2, got 17") and it then filtered by `organisasi_id`.
- **Checks (orchestrator, same tree):** `vitest run apps/tempah/src/demo apps/tempah/src/benih scripts/demo-set-semula.test.mjs
  scripts/semak-i18n`: 9 files, 64 tests passed; `pnpm -s typecheck` passed; `biome check` on the changed files: no errors.

## Hooks — what they printed (quoted from `KAIT_LOG`)

```
2026-12-01T03:43:58.948Z selepas-tulis scripts/demo-set-semula.test.mjs [kait] no check applies
2026-12-01T03:43:58.890Z selepas-tulis scripts/demo-set-semula.test.mjs [kait] no check applies
2026-12-01T03:43:58.983Z selepas-tulis scripts/demo-set-semula.test.mjs [kait] no check applies
2026-12-01T03:43:59.143Z selepas-tulis scripts/demo-set-semula.test.mjs [kait] no check applies
2026-12-01T03:43:59.452Z selepas-tulis scripts/demo-set-semula.test.mjs [kait] no check applies
2026-12-01T03:46:04.347Z selepas-tulis scripts/demo-set-semula.test.mjs [kait] no check applies
2026-12-01T03:46:04.376Z selepas-tulis scripts/demo-set-semula.test.mjs [kait] no check applies
2026-12-01T04:05:33.067Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

The stop hook wrote no line to this session's `KAIT_LOG`.

## Edited by Claude Code (orchestrator)
- `docs/kiro/sesi/J4-3-ujian-set-semula.md` (this log), `docs/kiro/kredit.tsv` (one row), regenerated `apps/laman/src/lib/angka.json`
  and the X-ray files by running `node scripts/angka-laman.mjs` and `pnpm xray:jana` (no hand edits); `docs/02-DECISIONS.md` (D109,
  and the corrected Measured line of D108).

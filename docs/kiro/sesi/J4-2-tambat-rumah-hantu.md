# J4-2 — Fix: the haunted-house bookings follow the demo reset instead of the frozen template instant

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-01T03:20:44Z → 03:41:54Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/7695d2b2-2417-4d21-a52d-e9245997f97a` (`scripts/kiro-sesi.sh "Task J4-2 — fix: the haunted-house"`).
- **Credits:** **6.11** metered in the session file (13 entries). `/usage`: kiroween-26 1686.30 → **1692.42**/4000.
- **Kiro features used:** custom agent `rangka`; allow-listed `vitest` and `typecheck`; `postToolUse` hook on each write
  (`vitest apps/tempah` on the demo code); `stop` hook (i18n + typecheck).
- **Why:** a review of J4-1 found the live haunted-house grid empty on the next open night. The demo reset seeded
  `benih-rumah-hantu.json` at the frozen instant of the Tempah template row (21 Nov), so its bookings sat on 21 and 22 Nov. And
  because `semaiTempah` skips a booking whose title already exists, a persistent organisation would go stale anyway.
- **Prompt (summary):** `semaiTempahDemo(db, saatTemplat, sekarang)` seeds the template file at the template instant as before and the
  haunted house at the reset instant through a new `semaiSemulaTempah`, which deletes every booking of that organisation (rooms and
  settings stay) and then runs `semaiTempah`; `scripts/demo-set-semula.ts` passes both instants; new tests in
  `apps/tempah/src/demo/semai.test.ts` with dates computed from `hariBukaKe` and the opening hours in `packages/teras/benih.json`.
  Full prompt: `state/kiro/J4-2-prompt.txt` (git-ignored).
- **Files written by Kiro:** `apps/tempah/src/demo/semai.ts`, `scripts/demo-set-semula.ts`, `apps/tempah/src/demo/semai.test.ts` (new).
- **Checks (Kiro):** `vitest run apps/tempah/src/demo apps/tempah/src/benih`: 7 files, 53 tests passed (6 new). It reported that
  `scripts/demo-set-semula.test.mjs` "runs twice … equal tables the second time" now failed (55 of 56): the two re-seeded rows get a
  new id and creation time at every reset. It asked which way to fix the test; session J4-3 did that. It could not run `biome check`
  (refused by the sandbox). Deviation it named: "10 days later on a closed Monday" is a Sunday from its Thursday start, so it used 11.

## Hooks — what they printed (quoted from `KAIT_LOG`)

```
2026-12-01T03:21:55.655Z selepas-tulis scripts/demo-set-semula.ts [kait] no check applies
2026-12-01T03:27:52.265Z selepas-tulis apps/tempah/src/demo/semai.ts [kait] vitest apps/tempah: OK
2026-12-01T03:28:50.057Z selepas-tulis apps/tempah/src/demo/semai.ts [kait] vitest apps/tempah: OK
2026-12-01T03:28:51.195Z selepas-tulis apps/tempah/src/demo/semai.ts [kait] vitest apps/tempah: OK
2026-12-01T03:29:34.688Z selepas-tulis apps/tempah/src/demo/semai.test.ts [kait] vitest apps/tempah: OK
2026-12-01T03:32:02.759Z selepas-tulis apps/tempah/src/demo/semai.test.ts [kait] vitest apps/tempah: OK
2026-12-01T03:37:20.751Z selepas-tulis apps/tempah/src/demo/semai.test.ts [kait] vitest apps/tempah: OK
2026-12-01T03:49:23.351Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

The `tamat` (stop) lines were written at 03:49, after the session had returned at 03:41: the stop hook (i18n + typecheck) finished
late on a loaded host.

## Edited by Claude Code (orchestrator)
- `docs/kiro/sesi/J4-2-tambat-rumah-hantu.md` (this log), `docs/kiro/kredit.tsv` (one row), regenerated files listed in the J4-3 log.
- No product code. A sabotage control by the orchestrator (delete line removed from `semaiSemulaTempah`, file restored after): 3 of
  the 6 new tests fail (the two re-anchor runs and the visitor-booking test).

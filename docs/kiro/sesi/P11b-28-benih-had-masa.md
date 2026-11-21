# P11b-28 — teras seed tests get an explicit 60 s timeout (load-dependent failure in the local gate) (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T07:10:49Z → 07:12:37Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/aaaddcf7-d04b-42c5-a5de-7926055759c9` (`scripts/kiro-sesi.sh "Task P11b-28"`).
- **Credits:** **0.94** (`/usage` kiroween-26: 1379.49 before → 1380.43 after, of 4000).
- **Kiro features used:** custom agent `rangka` with its steering, agent hooks `postToolUse` + `stop`. Its shell call was refused
  (non-interactive mode); the orchestrator ran every check below.
- **Why:** task 19 of the demo spec ends with `bash scripts/gerbang-ujian.sh`. Its first run (06:57–07:09 UTC, host load 8–21) passed
  lint and typecheck and 2397 of 2398 tests; `packages/teras/src/benih/benih.test.ts` "leaves tetapan rows … identical when nothing
  changed" failed "Test timed out in 5000ms" (5196 ms). The same file alone passed 6/6. Each test there runs the full teras seed
  (password hashing) once or twice and relied on vitest's default 5 s.
- **Prompt (summary):** test code only; a 60 s timeout on the `semai` describe in the style of the other DB tests, a one-line reason
  comment, no assertion, name or order change, no other file.
- **Files written by Kiro:** `packages/teras/src/benih/benih.test.ts` (`describe("semai", { timeout: 60_000 }, …)` + comment).
- **Edited by Claude Code (orchestrator):** none in the test. The prompt, this log, `kredit.tsv`, D89.
- **Checks run by the orchestrator:**
  - file alone: 6/6 (tests 13.3 s, load 17);
  - **control:** the option set to `{ timeout: 50 }` → 6/6 red "Test timed out in 50ms" (the describe option reaches the nested
    describe and every test), then restored to `60_000`;
  - `biome check` clean; second full `bash scripts/gerbang-ujian.sh`: rc 0, 2398/2398 (17 min).

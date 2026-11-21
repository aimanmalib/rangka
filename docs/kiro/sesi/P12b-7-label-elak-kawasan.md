# P12b-7 — X-ray: a label avoids other marked regions when it can (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T11:01:15Z → 11:02:53Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/0ff1d62b-9408-4622-9440-71176089a713` (`scripts/kiro-sesi.sh "Task P12b-7"`).
- **Credits:** **2.09** (`/usage` kiroween-26: 1455.87 → 1457.96 of 4000).
- **Kiro features used:** custom agent `rangka`; hooks `postToolUse` (vitest `packages/aplikasi` OK ×3), `stop` (i18n OK, typecheck OK).
- **Prompt (summary):** a candidate that intersects another marked region's frame ranks below every clean candidate (the report h1 case), with a unit test of that geometry and a property test. Full prompt: `state/kiro/P12b-7-prompt.txt`.
- **Files written by Kiro:** `packages/aplikasi/src/xray/{letak.ts,susun.ts}`, new `letakLain.test.ts`.
- **Edited by Claude Code (orchestrator):** none.
- **Checks run by the orchestrator:** xray vitest 91/91; tsc 0.

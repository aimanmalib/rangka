# P4-1 — Custom agent `rangka` with hooks, and standalone IDE hook files

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`)
- **Start / end (UTC):** 2026-11-17T04:27:04Z → 2026-11-17T04:28:04Z
- **Credits:** **1.06** (`/usage` kiroween-26: 2.42 → 3.48 of 4000, read before and after this one session).
- **Kiro features used:** steering (loaded automatically), file read/write tools. This session *creates* the custom agent and its hooks; the first session that runs them is P4-2.
- **Files written by Kiro:** `.kiro/agents/rangka.json`, `.kiro/agents/prompts/rangka.md`, `.kiro/hooks/semak-i18n.json`, `.kiro/hooks/vitest-pakej.json`, `.kiro/hooks/README.md`, `scripts/kait/kait.mjs`, `scripts/kait/kait.test.mjs`, `scripts/kait/konfig.json`, `scripts/kait/{mula,selepas-tulis,tamat}.sh`.

## Checks run by Claude Code (orchestrator)
- `kiro-cli agent validate --path .kiro/agents/rangka.json` → exit 0; `kiro-cli agent list` shows `rangka  Workspace`.
- `vitest run scripts/kait` → 8 passed. `bash scripts/kait/mula.sh` → `[kait] i18n: OK`; a fake `postToolUse` event for
  `packages/teras/mesej/en.json` piped into `selepas-tulis.sh` → `[kait] i18n: OK`.

## Edited by Claude Code (orchestrator)
- Kiro reported two loose ends; both were fixed by hand:
  - `scripts/kait/kait.mjs` kept the i18n and typecheck commands as constants. They now come from `konfig.json`
    (`i18nArahan`, `typecheckArahan`), like the vitest command already did.
  - `.kiro/steering/bahasa.md` named message files `messages/`; the repo uses `mesej/`. The steering file now says `mesej/`, so the hook regex and the steering match.
- `biome check --write --unsafe` on the new files (quote style, a template literal, an optional chain). No behaviour change; tests still 8/8.

## Kiro's own report (kept, shortened)
All 11 files were created and nothing was run. The agent embeds hooks as an object keyed by camelCase events. `kait.mjs` exits 1 only on an internal error, so a hook never blocks a write. Kiro also noted that the prompt caps files at 300 lines while steering allows 600, and it used 300.

## Prompt

```text
Task P4-1 for the Rangka pnpm monorepo: give this repo a Kiro custom agent with hooks, plus standalone IDE hook files. Do not run commands; only create the files listed. All config text in English. Every tunable value lives in the files below (no values buried in scripts).

Context (measured on this machine): kiro-cli 2.37.0 runs our headless sessions on the V2 engine. In 2.x an agent config embeds hooks as an OBJECT keyed by camelCase events, e.g. "hooks": {"agentSpawn": [{"command": "..."}], "postToolUse": [{"matcher": "fs_write", "command": "..."}], "stop": [{"command": "..."}]}; the command receives the hook event JSON on stdin; its stdout from agentSpawn is added to the agent's context. V2 fields: name, description, prompt ("file://..." allowed), tools, allowedTools, toolsSettings (fs_write.allowedPaths, execute_bash.allowedCommands), resources ("file://" globs), hooks, includeMcpJson, model. Standalone IDE hook files use the v1 schema: {"version":"v1","hooks":[{"name","trigger" (PascalCase: SessionStart, Stop, PostFileSave, ...),"matcher" (regex on file path / tool),"action":{"type":"command","command":"..."}}]}.

Files to create:
1. `.kiro/agents/rangka.json` — agent "rangka" (description: builds Rangka apps on the shared skeleton; BM + EN; no hard-coded values).
   - prompt: "file://./prompts/rangka.md" (path relative to the agent file).
   - tools: ["fs_read", "fs_write", "execute_bash", "glob", "grep"]; allowedTools: ["fs_read", "glob", "grep"] (writes and shell stay explicit/trusted per session).
   - toolsSettings.fs_write.allowedPaths: ["apps/**", "packages/**", "konsep/**", "powers/**", ".kiro/specs/**", "scripts/**", "e2e/**"] (never .env, state/, deploy/, .git).
   - toolsSettings.execute_bash.allowedCommands: read-only/test commands only: "pnpm -s vitest run.*", "pnpm -s typecheck", "pnpm -s lint", "node scripts/semak-i18n.mjs", "git status.*", "git diff.*".
   - resources: "file://.kiro/steering/**/*.md", "file://.kiro/specs/**/*.md", "file://docs/REKA.md".
   - hooks (object form): agentSpawn → `bash scripts/kait/mula.sh` ; postToolUse with matcher "fs_write" → `bash scripts/kait/selepas-tulis.sh` ; stop → `bash scripts/kait/tamat.sh`.
   - includeMcpJson: true.
2. `.kiro/agents/prompts/rangka.md` — the agent's system prompt (≤ 60 lines): the skeleton idea (shared parts in packages/, app-specific in apps/<name>), BM + EN message files for every user-facing string (apps/<app>/mesej/{ms,en}.json, packages/teras/mesej), tokens from packages/ui/tokens.css only (no raw hex in components), docs/REKA.md bans (no backdrop-filter, no filter: blur, no ALL CAPS labels, no emoji icons, ≥ 44 px touch targets, no overflow at 320 px), demo data must be invented (no real people, celebrities, real schools or third-party logos), small modules (< 300 lines per file), read hook output and fix what it reports before finishing.
3. `scripts/kait/konfig.json` — hook settings: {"mesej": "regex of message-file paths, e.g. (^|/)mesej/[^/]+\\.json$", "pakej": "regex for packages/ source paths, e.g. ^packages/[^/]+/src/", "vitestArahan": ["pnpm","-s","vitest","run","--reporter=dot"], "hadBarisOutput": 40}.
4. `scripts/kait/kait.mjs` — Node 22 ESM, no dependencies, small (≤ 150 lines), exported pure helpers + CLI:
   - `laluanDariAcara(json)`: from a hook event JSON (stdin) return the written file path(s); accept the shapes {tool_input:{path}}, {tool_input:{file_path}}, {tool_input:{ops:[{path}]}} and {filePath} (IDE); return [] when none. Make paths repo-relative (strip the cwd prefix).
   - `pilihSemakan(laluan[], konfig)`: returns {i18n:boolean, vitest:boolean} — i18n when any path matches konfig.mesej, vitest when any matches konfig.pakej.
   - CLI `node scripts/kait/kait.mjs <mula|selepas-tulis|tamat|fail <path>>`: mula = run semak-i18n and print a 1-line summary "[kait] i18n: OK" or the problems; selepas-tulis = read stdin, run only the checks pilihSemakan selects (vitest scoped to the package folder of the changed file: `pnpm -s vitest run --reporter=dot <packages/x>`), print trimmed output (hadBarisOutput lines) prefixed "[kait]"; fail <path> = same as selepas-tulis for one path (used by IDE hooks); tamat = semak-i18n + `pnpm -s typecheck`, print summary. Always exit 0 except: exit 1 only for internal errors (hooks must never block a write). Use child_process.spawnSync with an argv array (no shell string).
5. `scripts/kait/mula.sh`, `scripts/kait/selepas-tulis.sh`, `scripts/kait/tamat.sh` — 3-line bash wrappers (`set -euo pipefail`, cd to repo root from the script folder, `exec node scripts/kait/kait.mjs <mode>`; selepas-tulis passes stdin through).
6. `scripts/kait/kait.test.mjs` — vitest tests for laluanDariAcara (all four shapes + empty) and pilihSemakan (message file → i18n only; packages/teras/src file → vitest only; apps page → neither) using a fixture konfig object inside the test (not the real konfig.json).
7. `.kiro/hooks/semak-i18n.json` (v1): trigger PostFileSave, matcher "mesej/[^/]+\\.json$", action command `node scripts/kait/kait.mjs fail {{filePath}}`.
8. `.kiro/hooks/vitest-pakej.json` (v1): trigger PostFileSave, matcher "^packages/[^/]+/src/.*\\.tsx?$", same action command.
9. `.kiro/hooks/README.md` — 15 lines: which hooks exist, where they run (CLI agent hooks in .kiro/agents/rangka.json run in headless `kiro-cli chat --agent rangka`; .kiro/hooks/*.json are the IDE v1 files), and that both call scripts/kait/kait.mjs so behaviour is identical.
```

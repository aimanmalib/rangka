# P14-1 — Repo numbers for the jury package: `scripts/angka.mjs` (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set.
- **Run (UTC):** 2026-11-21T20:16:00Z → 20:18:12Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/7a86db0c-dffd-4d8d-b9e5-664f30282bce` (`scripts/kiro-sesi.sh "Task P14-1"`).
- **Credits:** **4.21** (`/usage` kiroween-26: 1541.03 → 1545.24 of 4000).
- **Kiro features used:** custom agent `rangka` (steering + specs as resources); `postToolUse` hook on each of the 4 writes
  (`[kait] no check applies` — scripts/*.mjs have no hook check); allow-listed `pnpm -s vitest run scripts/angka.test.mjs` (13 passed).
  Kiro's two attempts to run `node scripts/angka.mjs --md` were refused (`node` is not on the agent's command allow-list and approval is
  not possible headless); Kiro reported that and did not work around it.
- **Why:** plan item P14 (jury package) — every number in README.md and docs/HOW-WE-USED-KIRO.md must come from the repo, not from memory.
- **Prompt (summary):** write only `scripts/angka.mjs` + `scripts/angka.test.mjs` in the style of `scripts/peratus-rangka.mjs` (Node 22, ESM, no
  dependencies, reuse `scripts/xray-bersama.mjs`, no git calls). One deterministic JSON object: session-log count, credit sum of
  `docs/kiro/kredit.tsv`, steering/hook/agent counts, MCP tools registered by `packages/mcp-rangka`, per-spec requirements / correctness
  properties / tasks / ticked tasks, test-file and property-test-file counts, e2e scripts, BM/EN message pairs and leaf keys, apps, and the
  X-ray skeleton share copied from `peratus.json`; `--md` prints a table with a source column. Tests on fixtures in a temp dir plus one shape
  test on the real repo that asserts no current values. Full prompt: `state/kiro/P14-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `scripts/angka.mjs` (256 lines), `scripts/angka.test.mjs` (243 lines).
- **Rules Kiro chose (from its report):** MCP tools = `.registerTool("name", …)` / `.tool("name", …)` calls with a string first argument in
  non-test `.ts` under `packages/mcp-rangka/src`; a property id counts when it is the first token of a numbered item, bullet or table row in
  the `## … Correctness properties` section (whole file when the design has no such section — `rangka-teras` keeps X1–X3 under X-ray);
  `kredit.abaikan` = 1-based line numbers; arrays count as one leaf key.
- **Edited by Claude Code (orchestrator):** `biome format --write scripts/angka.mjs` (line wrapping only; Biome reported a format diff). In the same slice the orchestrator ticked five task boxes that were done but
  never ticked — `.kiro/specs/rangka-teras/tasks.md` tasks 8 (built in P4b) and 9 (P4), `.kiro/specs/tempah/tasks.md` tasks 1–3 (P6:
  `apps/tempah` generated, `tarikhDiZon`/`tambahHari` live in `packages/teras/src/waktu/tarikh.ts`, Tempah tables + migrations) — so the
  script's `tugasSiap` matches the work. It then wrote the jury documents (README, HOW-WE-USED-KIRO, GLOSSARY, community files, CI workflow)
  by hand, quoting this script's output.
- **Checks run by the orchestrator:** `pnpm -s vitest run scripts/angka.test.mjs` 13/13; `node scripts/angka.mjs --md` rc 0 (169 session logs
  before this one, 1590.21 credits over 153 rows, 4 MCP tools, specs tempah 14 R / 16 P / 24 tasks, hadir 14 / 19 / 36, demo 8 / 10 / 19).

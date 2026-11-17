# P5b-1 — Kiro power `rangka` (Agent Plugins format)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (V2 engine, model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T10:55:06Z → 2026-11-17T10:56:15Z (the `stop` hook finished at 10:56:58Z)
- **Credits:** counted with P5b-2 and the probe sessions: **4.76** in total (`/usage` kiroween-26: 71.38 → 76.14 of 4000). `/usage` was read
  before P5b-1 and after P5b-2 only, so the split is not known.
- **Kiro features used:** custom agent `rangka`, agent hooks (`postToolUse` on `fs_write`, `stop`), file tools; the power format
  itself (`plugin.json` + `mcp.json` + `skills/<name>/SKILL.md`, from kiro.dev/docs/powers/create).
- **Files written by Kiro:** `powers/rangka/plugin.json`, `mcp.json`, `README.md`, `skills/new-app/SKILL.md`,
  `skills/screen-from-spec/SKILL.md`, `skills/screen-from-spec/references/checklist.md`.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- Each write: `selepas-tulis powers/rangka/plugin.json [kait] no check applies` (no messages or packages touched).
- `stop` (10:56:58Z): `tamat [kait] i18n: OK`.

## Edited by Claude Code (orchestrator)
- None in this session. Kiro read the four tool sources in `packages/mcp-rangka/src/alat/` before writing the skills.

## Checks run by Claude Code (orchestrator)
- `kiro-cli powers install ./powers/rangka` → `Installed power "rangka"`; the copy is in `~/.kiro/powers/installed/rangka/`.

## Prompt

```text
Task P5b (Rangka): package the Rangka skeleton as a Kiro power, following the Agent Plugins format (https://agent-plugins.org/schemas/1.0.0/plugin.schema.json). Write original files only; do not run commands, the agent hooks run the checks.

Create the folder `powers/rangka/` with:

1. `powers/rangka/plugin.json` — `$schema` "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json", `name` "rangka", `version` "0.1.0", a one-sentence `description` (a bilingual BM + EN SaaS skeleton: generate an app, read its settings schema and spec requirements, scaffold screens), `author` {"name": "Sasa Teguh"}, `license` "MIT", and `keywords` that match how a developer would talk about this repo: "rangka", "skeleton", "new app", "scaffold", "settings schema", "tetapan", "spec requirement", "bilingual", "BM", "screen".

2. `powers/rangka/mcp.json` — `$schema` "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json", one stdio server named "rangka" that starts our existing MCP server the same way `.kiro/settings/mcp.json` does: command "pnpm", args ["--silent", "-C", "packages/mcp-rangka", "mula"]. No secrets, no env values. (The command is relative to the repository root, so the power only works inside a Rangka checkout; say so in the README.)

3. Two skills, each `powers/rangka/skills/<name>/SKILL.md` with YAML front matter (`name`, `description`) and short numbered steps. First call the MCP tools (`senarai_modul`, `skema_tetapan`, `keperluan_spec`, `cipta_skrin` — read `packages/mcp-rangka/README.md` and `packages/mcp-rangka/src/alat/*.ts` for their real inputs and outputs; do not invent parameters), then edit files.
   - `skills/new-app/SKILL.md`: start a new app on the skeleton: `pnpm rangka baharu <name>` (rules in `packages/penjana/konfig.json`: read it for the name rules and reserved names instead of copying numbers into the skill), then `pnpm install`, then fill `apps/<name>/konfig.json` and the BM + EN message files; checks: `node scripts/semak-i18n.mjs`, `pnpm -s typecheck`.
   - `skills/screen-from-spec/SKILL.md`: turn one requirement of a spec under `.kiro/specs/` into a screen: `keperluan_spec` → `skema_tetapan` (which settings the screen may read) → `cipta_skrin` → fill both message files → test. Rules from `.kiro/steering/`: every user-facing string in BM and EN message files, no hard-coded values (settings or konfig), tokens from `packages/ui`, no `backdrop-filter`/`filter: blur`.
   Put one short reference file at `powers/rangka/skills/screen-from-spec/references/checklist.md` (the done-checklist for a screen: both locales, 320 px no overflow, empty/error/loading states, test).

4. `powers/rangka/README.md` (English): what the power gives an agent, the file tree, how to install it locally (`kiro-cli powers install ./powers/rangka`, or in the IDE: Powers panel → Add Custom Power → Import power from a folder), the keywords that activate it, and the limit that it runs the repo's own MCP server so it must be used from the repo root.

Keep each SKILL.md under 60 lines. Do not touch any file outside `powers/rangka/`.
```

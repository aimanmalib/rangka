# Hooks

Two sets of hooks check the repo after changes. Both call `scripts/kait/kait.mjs`,
so behaviour is identical. Settings (regexes, vitest command, output line limit) live
in `scripts/kait/konfig.json`.

## CLI agent hooks

Defined in `.kiro/agents/rangka.json` and run in headless `kiro-cli chat --agent rangka`:

- `agentSpawn`: `scripts/kait/mula.sh` runs the i18n check. Its output enters the context.
- `postToolUse` (matcher `fs_write`): `scripts/kait/selepas-tulis.sh` runs only the checks that match the written file.
- `stop`: `scripts/kait/tamat.sh` runs the i18n check and typecheck.

## IDE hooks (v1 files in this folder)

- `semak-i18n.json`: on save of `mesej/*.json`, checks that BM and EN keys match.
- `vitest-pakej.json`: on save of `packages/*/src/**/*.ts(x)`, runs vitest for that package.

Hooks print lines prefixed `[kait]` and never block a write. They exit 1 only on an internal error.

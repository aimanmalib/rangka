# P6-4 — Generator reads `*.templat` template files (duplicate-code gate vs generated apps)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T12:19:06Z → 2026-11-17T12:20:53Z (the `stop` hook finished at 12:21:29Z)
- **Credits:** **2.76** (`/usage` kiroween-26: 91.57 → 94.33 of 4000).
- **Kiro features used:** custom agent `rangka`, agent hooks (`postToolUse` ran the penjana tests on every write, `stop`), file tools.
- **Why:** after P6-3, `pagar semak` failed: every file of `apps/tempah` that the generator copied was a 10+ line duplicate of the same
  file in `packages/penjana/templat/`. The template now holds only `*.templat` files (not measured as code); the generated apps are the
  linted and type-checked proof that the template works.
- **Files written by Kiro:** `packages/penjana/konfig.json` (`akhiranTemplat`), `src/fail.mjs`, `src/penjana.mjs`, `bin/rangka.mjs`,
  `mesej/{ms,en}.json` (`ralat.tanpaAkhiran`), `src/penjana.test.mjs`, `src/cli.test.mjs`, `powers/rangka/skills/new-app/SKILL.md`.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- `selepas-tulis packages/penjana/src/penjana.test.mjs [kait] vitest packages/penjana: OK` (every write to the package ended OK).
- `stop` (12:21:29Z): `tamat [kait] i18n: OK` / `[kait] typecheck: OK`.
- Kiro's two shell calls chained several commands with `;` and pipes, so the allow-list refused both; it reported the checks as not run.

## Edited by Claude Code (orchestrator)
- Before the session: `git mv` of the 21 files under `packages/penjana/templat/` to `<name>.templat` (Kiro cannot rename files).
- After: `biome check --write` on `bin/rangka.mjs` and `src/penjana.test.mjs` (import order only).
- `.kiro/agents/prompts/rangka.md`: new "Shell" section — one allow-listed command per call, no chaining.

## Checks run by Claude Code (orchestrator)
- `vitest --project @rangka/penjana --project @rangka/mcp-rangka`: 46 tests passed. `pnpm -s lint` and `pnpm -s typecheck` clean.
  `pagar semak` LULUS. `pnpm rangka baharu contoh --kering` lists `apps/contoh/...` paths with no `.templat` suffix.

## Prompt

```text
Task P6-4 (Rangka): make the app generator read template files that carry a `.templat` suffix.

Why: the repo's duplicate-code gate (`pagar`) flags every generated app because its files are line-for-line copies of the template files in `packages/penjana/templat/` (both are measured as code). From now on the template folder holds only `*.templat` files, which the gate does not measure; the generated apps (`apps/tempah`, later `apps/hadir`) are the real, type-checked and linted code that proves the template works. The orchestrator has already renamed every file under `packages/penjana/templat/` with `git mv` to `<original name>.templat` (for example `src/app/[locale]/page.tsx.templat`, `package.json.templat`). You cannot rename files; do not try.

Do this in `packages/penjana`:
- `konfig.json`: add `"akhiranTemplat": ".templat"` (the generator reads the suffix from config, not from code).
- `src/fail.mjs` and/or `src/penjana.mjs`: when reading the template folder, only take files whose name ends with the suffix and drop the suffix from the planned path (`page.tsx.templat` → `page.tsx`). A file in the template folder WITHOUT the suffix is an error that names the file (so a forgotten rename fails loudly instead of being skipped). Keep the `--kering` output and every message key working; add BM + EN messages to `mesej/ms.json` and `mesej/en.json` if you add a new error message.
- Tests (`src/penjana.test.mjs`, `src/cli.test.mjs`): a unit test that the suffix is stripped from paths (including nested `[locale]` folders); a test that a template file without the suffix is refused with an error naming it; keep the test that plans the REAL template folder for "contoh" and checks that no planned path ends with `.templat`, that `src/app/[locale]/page.tsx`, `package.json`, `konfig.json`, `mesej/ms.json` and `mesej/en.json` are planned, and that ms/en keys match.
- Also check `packages/mcp-rangka` (`src/alat/modul.ts` and its test) and `powers/rangka/skills/new-app/SKILL.md`: if they mention template file names or say the template is checked by lint/typecheck, update the text to the new rule (template = `*.templat`, verified by the generated apps). Update the generator's README or JSDoc if it describes the template.

You may run: `pnpm -s vitest run --project @rangka/penjana --project @rangka/mcp-rangka`, `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`, `git status`, `git diff`. Run them at the end until they pass. List every file you changed.
```

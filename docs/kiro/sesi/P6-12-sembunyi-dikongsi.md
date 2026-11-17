# P6-12 — one shared visually-hidden text component (duplicate-code gate)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T15:38:45Z → 2026-11-17T15:43:42Z
- **Kiro session:** `~/.kiro/sessions/cli/0cacd334-beb1-4daf-b2c7-77f2e58ab190`
- **Credits:** **1.43** (`/usage` kiroween-26: 207.77 → 209.20 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (`postToolUse` vitest after each write; hook log 9 lines, all OK), allow-listed shell.
- **Files written by Kiro:**
  - New: `packages/ui/src/komponen/TeksTersembunyi.tsx` and its test.
  - Changed: `packages/ui/src/komponen/{index.ts,Jadual.tsx,jadual.module.css}` and `apps/tempah/src/komponen/{GridSlot.tsx,gridSlot.module.css}`.

## Why
After P6-9, `pagar semak` failed. The visually-hidden CSS block in `tersembunyi.module.css` had been copied into `jadual.module.css` and `gridSlot.module.css`.

## Result
The block exists once. `Jadual` and `GridSlot` use the new `TeksTersembunyi` component. Kiro's runs: `@rangka/ui` 107 tests and `@rangka/tempah` 212 tests passed, and `typecheck` and `lint` were clean. Claude then ran `pagar semak`: LULUS.

## Prompt

```text
Task P6-12 (Rangka): the duplicate-code gate (`pagar`) fails because the same visually-hidden CSS block (`position:absolute; width:1px; height:1px; margin:-1px; padding:0; overflow:hidden; clip-path:inset(50%); white-space:nowrap; border:0`) now exists three times: `packages/ui/src/komponen/tersembunyi.module.css` (the shared one, used by `Memuat.tsx` and `KalendarBulan.tsx`), plus new copies `.sembunyi` in `packages/ui/src/komponen/jadual.module.css` and `apps/tempah/src/komponen/gridSlot.module.css` (added in P6-9). Fix:
1. Add a tiny component `packages/ui/src/komponen/TeksTersembunyi.tsx` (`<span>` with the class from `./tersembunyi.module.css`, props `children`) and export it from `packages/ui/src/komponen/index.ts`. Add one unit test next to it in the style of the existing component tests.
2. `Jadual.tsx`: use `./tersembunyi.module.css` (or `TeksTersembunyi`) for the hidden column label; delete `.sembunyi` from `jadual.module.css`.
3. `apps/tempah/src/komponen/GridSlot.tsx`: use `TeksTersembunyi` from `@rangka/ui/komponen` for the continuation-cell text; delete `.sembunyi` from `gridSlot.module.css`.
Change nothing else. Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s vitest run --project @rangka/ui`, then `pnpm -s vitest run --project @rangka/tempah`, then `pnpm -s typecheck`, then `pnpm -s lint`. List the files you changed.
```

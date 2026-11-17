# P4b-8 — Home hero links stack on narrow phones

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep --model claude-haiku-4.5` (model `claude-haiku-4.5`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T07:37:11Z → 2026-11-17T07:37:42Z
- **Credits:** **0.09** (`/usage` kiroween-26: 48.89 → 48.98 of 4000).
- **Kiro features used:** custom agent `rangka` (prompt, steering + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Files written by Kiro:** `apps/laman/src/app/[locale]/laman.module.css`

## Hooks — what they printed (quoted from `KAIT_LOG`)
- 1 `postToolUse`: `no check applies` (CSS). `stop` (07:37:40Z) still reported the P4b-7 type error in `Jadual.tsx`
  (`error TS2322`), because this session touched only CSS. P4b-9 fixed it.

## Prompt

```text
Task P4b-8 (Rangka, one CSS fix in apps/laman/src/app/[locale]/laman.module.css only). Do not run commands yourself; the agent hooks run the checks.
At 320 px the home hero's two links ("Sign in" = .butangUtama, "See the skeleton components" = .butangKedua) sit in `.pautanHero` (flex, wrap). The second label is wider than the 272 px column, so it wraps onto two lines inside a stretched box while the first stays narrow, which looks accidental. Fix: below 480 px (`@media (max-width: 479.98px)`) make `.pautanHero` a single column where both links are full width (`flex-direction: column; align-items: stretch`); also give `.butangUtama` and `.butangKedua` `text-align: center` and `padding-block: var(--ruang-1)` so a wrapped label still looks deliberate. At 480 px and above nothing changes. Use tokens only. List the file you changed.
```

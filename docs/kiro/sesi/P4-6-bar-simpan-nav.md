# P4-6 — Phone save bar sits above the bottom navigation; nav height as a token

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `claude-haiku-4.5`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set so hook output is kept
- **Start / end (UTC):** 2026-11-17T05:28:21Z → 2026-11-17T05:29:10Z
- **Credits:** **0.19** (`/usage` kiroween-26: 18.13 → 18.32 of 4000, read before and after this one session).
- **Kiro features used:** custom agent `rangka` (prompt, steering + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Files written by Kiro:** `packages/ui/tokens.css` (`--tinggi-nav`), `apps/laman/src/app/[locale]/o/[slug]/nav.module.css`, `apps/laman/src/app/[locale]/o/[slug]/tetapan/tetapan.module.css`

Found by the orchestrator in a WebKit iPhone 13 screenshot: the settings page's sticky save bar covered the new bottom navigation.

## Hooks — what they printed (quoted from `KAIT_LOG`)
- 3 × `postToolUse` (CSS files, `no check applies`); `stop` (05:30:42Z): `i18n: OK` / `typecheck: OK`.

## Edited by Claude Code (orchestrator)
- `apps/laman/src/app/[locale]/o/[slug]/kerangka.module.css`: Kiro left the last `64px` literal, so it was replaced with `var(--tinggi-nav)`.

## Checks run by Claude Code (orchestrator) after P4-3 … P4-6
- `biome check .` clean · `pnpm -s typecheck` clean · `vitest run` 22 files / 193 tests passed · `semak-i18n` 0 problems · `pagar semak` LULUS.
- WebKit iPhone 13, 320 px and 1440 px against `next dev` with a seeded scratch DB, signed in as each demo role:
  - Pages checked: the dashboard (ms + en), the settings page, the account menu opened after scrolling, a member without the admin role
    on the settings page (calm refusal, only "Dashboard" in the nav), and a non-member (refusal). The home page signed in lists 1
    organisation for the staff user, and so does the sign-in page.
  - No page overflows horizontally. Escape closes the menu. "Sign out" returns to `/en`, and the dashboard afterwards redirects to
    `/en/masuk?ke=%2Fen%2Fo%2Fsk-cempaka-biru`.

## Prompt

```text
Task P4-6 (Rangka, apps/laman + packages/ui) — one layout bug seen in WebKit iPhone 13. Do not run commands; hooks run checks. Tokens only, no raw numbers repeated across files.

On phones (< 1024 px) the settings page's sticky save bar (`.barSimpan` in apps/laman/src/app/[locale]/o/[slug]/tetapan/tetapan.module.css, `position: sticky; bottom: 0`) lies ON TOP of the new fixed bottom navigation (apps/laman/src/app/[locale]/o/[slug]/nav.module.css), so the nav is hidden on that page. docs/REKA.md: the one primary action sticks at the bottom ABOVE the navigation.
1. Add a token `--tinggi-nav: 64px` to packages/ui/tokens.css (next to `--tinggi-bar` if present, with a one-line comment) and use it in nav.module.css and kerangka.module.css instead of the literal 64px.
2. `.barSimpan`: below 1024 px use `bottom: calc(var(--tinggi-nav) + env(safe-area-inset-bottom))`; from 1024 px `bottom: 0` (desktop has the left rail, no bottom nav). Keep its solid `--kapur` background and top border so content scrolling under it stays hidden.
List the files you changed.
```

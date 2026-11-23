# P20-1 — Link-preview metadata (Open Graph + Twitter card) and OG card script (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set.
- **Run (UTC):** 2026-11-23T03:01:45Z → about 03:15:05Z, Kiro exited normally with its final report. The orchestrator's wrapper shell
  hit its own tool time limit while Kiro was still working, so the exit code was not captured; the orchestrator waited for the Kiro
  process by PID and then took `/usage` and the session id by hand.
- **Kiro session:** `~/.kiro/sessions/cli/936cfc21-13a2-4784-8e1c-487250378b52` (`scripts/kiro-sesi.sh "Task P20-1"`).
- **Credits:** **11.56** (`/usage` kiroween-26: 1545.24 → 1556.80 of 4000).
- **Kiro features used:** custom agent `rangka` (steering + specs as resources); `postToolUse` hook on all 35 writes (`[kait]`: vitest
  of the touched package, i18n pair check, typecheck; `no check applies` for `scripts/*.mjs`); allow-listed
  `pnpm -s vitest run …`, `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`. Kiro's one attempt to run
  `pnpm exec biome check --write` was refused (not on the agent's allow-list, no approval headless); Kiro applied the formatting by hand.
- **Why:** shared links to the three demo apps showed no picture or title in WhatsApp, Telegram, X or LinkedIn: the raw HTML had no
  `og:image`, `og:title` or `twitter:card`. `<head>` metadata only — no product feature, no visual change to any page.
- **Prompt (summary):** a shared helper in `packages/aplikasi/src/meta` (zod-validated `meta` block of `konfig.json`: public https origin
  and card size/weight budget; `metadataKongsi()` returns `metadataBase`, `openGraph`, `twitter` with `summary_large_image`); an
  optional third argument to `metadataAplikasi` (tempah, hadir; pinjam unchanged); laman's `generateMetadata` spreads the same helper;
  a new alt-text message key in BM and EN; `scripts/kad-og.mjs` renders a 1200×630 PNG per app and locale from the design tokens, the
  app's own icon and its message text, with sharp resolved through next (as `scripts/ikon-pwa.mjs` does). Full prompt:
  `state/kiro/P20-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `packages/aplikasi/src/meta/{metadataKongsi.ts,index.ts,metadataKongsi.test.ts}`,
  `packages/aplikasi/package.json` (`./meta` export), `packages/aplikasi/src/kulit/LayoutLokaliti.tsx` + `metadataAplikasi.test.ts`,
  `apps/{laman,tempah,hadir}/konfig.json` (`meta` block), `apps/{laman,tempah,hadir}/src/app/[locale]/layout.tsx`,
  `apps/{laman,tempah,hadir}/mesej/{ms,en}.json` (`kadOgAlt`), `scripts/kad-og.mjs`, `scripts/kad-og.test.mjs`.
- **Rules Kiro chose (from its report):** preview tags are added only for a valid locale; without `meta` the result of
  `metadataAplikasi` is unchanged (test asserts `openGraph`, `twitter`, `metadataBase` undefined); the app config loaders strip unknown
  keys, so layouts import `konfig.json` directly; card geometry is a fraction of the configured size; the description wraps by
  characters per line derived from the text column and ends with an ellipsis after 3 lines; the icon is embedded as a data URI; the
  PNG is a palette image to stay under budget.
- **Done by Claude Code (orchestrator):** ran `node scripts/kad-og.mjs` (6 PNGs, 1200×630, 20.7–23.3 KB each, budget 300 KB) and looked
  at the cards; ran `biome format --write video/garis.json video/JANA.json` (whitespace only, parsed JSON identical — these two files
  from the previous video slice failed `pnpm lint`); wrote this log, the `kredit.tsv` row and decision D102. No product code edited.
- **Checks run by the orchestrator:** `pnpm -s vitest run packages/aplikasi apps/laman/src` 46 files / 545 tests passed (the hook's
  timeouts in `auth.test.ts` / `demo/*.test.ts` were load from parallel hook runs; they pass alone); `pnpm -s typecheck` rc 0;
  `node scripts/semak-i18n.mjs` 6 pairs, 0 problems; `apps/laman` `next build` rc 0; local `next start` → `GET /en` HTML contains
  `og:image` = `https://rangka.sasateguh.com/og/en.png`, `og:title`, `twitter:card` = `summary_large_image`; `GET /og/en.png` → 200
  `image/png`. Deploy is a separate step.

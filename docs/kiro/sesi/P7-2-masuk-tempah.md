# P7-2 — Tempah task 15: sign-in page, auth route and the organisation layout guard

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T16:20:15Z → 2026-11-17T16:38:27Z
- **Kiro session:** `~/.kiro/sessions/cli/c0d0088b-97d5-4f1d-ad60-9075c2ce5f1d`
- **Credits:** **9.48** (`/usage` kiroween-26: 218.87 → 228.35 of 4000)
- **Kiro features used:** spec-driven task (task 15 ticked by Kiro), custom agent `rangka`, agent hooks (`postToolUse` vitest after each write,
  `stop` ran i18n + typecheck: both OK; hook log 631 lines), allow-listed shell. Two `ls node_modules` calls were refused by the shell
  allow-list (not on the list); Kiro read the folders with `fs_read` instead.
- **What the hooks caught:** during the session the `postToolUse` vitest runs reported failures in `skema.property.test.ts` (P11) several times.
  These are the known 5 s timeouts of that property test on the loaded host (noted in P6). The orchestrator's full run afterwards was green.
- **Files written by Kiro:**
  - New: `packages/aplikasi/src/akaun/{MenuAkaunApp.tsx,index.ts}` (account menu with sign-out, moved from laman), `packages/aplikasi/src/auth.ts`
    (`pengendaliAuth`, the better-auth route handler used by both apps), `apps/tempah/src/app/api/auth/[...all]/route.ts`,
    `apps/tempah/src/app/[locale]/masuk/{page.tsx,masuk.module.css}`, `apps/tempah/src/app/[locale]/o/[slug]/{layout.tsx,tolak.module.css}`,
    `apps/tempah/src/kerangka/BarRangkaTempah.tsx`, `apps/tempah/src/lib/keputusanLayout.ts` + test, `apps/tempah/src/konfig.test.ts`.
  - Changed: `packages/aplikasi/package.json`, `packages/teras/mesej/{ms,en}.json` (`akaun.*`, `peranan.*` moved in from laman),
    `apps/laman/mesej/{ms,en}.json`, `apps/laman/src/kerangka/BarRangkaLaman.tsx`, `apps/laman/src/app/api/auth/[...all]/route.ts`,
    `apps/tempah/{package.json,konfig.json}` (`tetapan.auth.urlAsasLalai`), `apps/tempah/src/{konfig.ts,lib/pelayan.ts}`,
    `apps/tempah/src/app/[locale]/o/[slug]/page.tsx` (outer shell removed, reads `muatKonteksOrg`), `apps/tempah/mesej/{ms,en}.json`,
    `pnpm-lock.yaml`, `.kiro/specs/tempah/tasks.md`.
- **Edited by Claude Code (orchestrator):** `git rm apps/laman/src/kerangka/MenuAkaunLaman.tsx` (unused after the move, listed by Kiro);
  this log, `kredit.tsv`, D21 in `docs/02-DECISIONS.md`.

## What Kiro reported
- The language switch on the sign-in page drops `?ke=` (it links to the bare path), the same as laman. Left for P7 task 20.
- `better-auth` in `apps/laman/package.json` is probably unused now that the route handler is shared; left in place.

## Checks run by Claude Code (orchestrator)
- `vitest --project laman --project @rangka/aplikasi --project @rangka/tempah`: 37 files, 360 passed. Typecheck, lint, `semak-i18n` (0 problems),
  `pagar semak` LULUS.
- `next dev` for laman (3105) and Tempah (3106) on one scratch DB: Tempah `/ms/o/sk-cempaka-biru` signed out → 307 to
  `/ms/masuk?ke=%2Fms%2Fo%2Fsk-cempaka-biru`; sign-in POST 200 with cookie `tempah.session_token`; org page then 200; a member of the other
  organisation gets the refusal panel (`role="alert"`, no organisation data); unknown slug 404. Laman sign-in still lands on its org page.
- WebKit iPhone 13, 320 px and 1440 px, through the real form: sign-in page, the grid after sign-in, the account menu opened after scrolling,
  the refusal page (EN), the empty-form errors (EN) and laman's org page: `scrollWidth == clientWidth` on all 12 shots. Screenshots `state/tangkap/P72-*`.
- The dev overlay showed one hydration warning: `caret-color: transparent` on inputs, which Playwright injects for screenshots. Not an app issue.
- Seen, not fixed here: on the first run the form was filled before hydration finished and the e-mail field came back empty. The e2e in task 20
  must wait for hydration.

## Prompt

```text
Task P7-2 (Rangka): implement task 15 of `.kiro/specs/tempah/tasks.md` — Tempah sign-in and the organisation layout. Task 14 is done: the shared glue is `@rangka/aplikasi/pelayan` (`ciptaPelayan({ namaKuki, bukaDb, urlAsasLalai })` → `dapatDb`, `dapatAuth`, `sesiSemasa`, `muatKonteksOrg`) and the sign-in form is `@rangka/aplikasi/masuk` (`BorangMasuk`); see how `apps/laman` consumes them (`src/lib/pelayan.ts`, `src/lib/konteksOrg.ts`, `src/app/[locale]/masuk/page.tsx`, `src/app/api/auth/[...all]/route.ts`, `src/app/[locale]/o/[slug]/layout.tsx`) and do the same in Tempah — import from the packages, never copy laman code (the duplicate-code gate fails on copies; if a piece you need exists only inside laman, move it into a package and make laman import it). Requirements R10, R1; design.md "Decisions the owner should know" no. 6. Do not start task 16 (permission matrix) or task 17.

What to build in `apps/tempah`:
1. `src/lib/pelayan.ts`: keep its own `bukaDb` (teras + Tempah migrations via `sediaDb`) and build everything from ONE `ciptaPelayan({ namaKuki: "tempah", … })` call; export `dapatDb`, `dapatAuth`, `sesiSemasa`, `muatKonteksOrg`. Existing callers of `dapatDb` keep working. The dev default for the auth base URL comes from `konfig.json` (add a validated key in `src/konfig.ts`, matching the dev port in `package.json`), never a literal in code; `BETTER_AUTH_URL` env wins.
2. `src/app/api/auth/[...all]/route.ts` (better-auth handler, like laman) and add `better-auth` (same exact version as laman) and `@rangka/aplikasi` if missing to `apps/tempah/package.json`, then run `pnpm install`.
3. `src/app/[locale]/masuk/page.tsx`: the Tempah sign-in page with the shared `BorangMasuk` (it honours `?ke=` through `sasaranSelamat`), the Tempah skeleton bar (`BarRangka` + `TogolBahasaApp` as the grid page uses today), a `GarisUkur` label and an h1. Texts from the core `masuk` namespace plus Tempah messages; page wrapper styles in a CSS module with tokens only.
4. `src/app/[locale]/o/[slug]/layout.tsx`: one guard for every page under the organisation, using `muatKonteksOrg(slug)`: `belum-masuk` → redirect to `/<locale>/masuk?ke=/<locale>/o/<slug>`; `tiada-org` → `notFound()`; `tiada-akses` → a refusal panel (`role="alert"`, the core text `ralat.tiadaAkses`, a link home) with NO organisation data shown; `ok` → the shell (`KerangkaAplikasi` with the org colour `tetapan.warna`, the bar with the organisation name, the user (name/email) and a sign-out action). If laman's account menu / sign-out piece is laman-only, move the reusable part into `@rangka/ui` or `@rangka/aplikasi` rather than copying it.
5. The day grid page `o/[slug]/page.tsx` now sits inside that layout: remove its own outer shell/bar (the layout provides it) and read the organisation and role from `muatKonteksOrg` (React `cache()` means one lookup per request). Booker names stay hidden in this task (task 16 decides who may see them). The home page link to the demo grid keeps working (signed-out users land on sign-in, then return to the grid).
6. Messages: identical keys in `apps/tempah/mesej/{ms,en}.json`; BM natural.

Tests (vitest, no React rendering needed): a pure helper that maps a `KonteksOrg` to the layout decision (redirect target / not found / refuse / show) with unit tests including the `?ke=` target encoding; a test that the Tempah konfig rejects a missing or malformed auth base URL. Keep each file under 300 lines; tokens only, no raw hex, no `backdrop-filter`/`filter: blur`.

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm install` after editing package.json, then `pnpm -s vitest run --project @rangka/tempah`, `pnpm -s vitest run --project laman`, `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`; fix until all pass. Tick task 15 in `tasks.md` when they pass. The orchestrator will sign in on `next dev` and take WebKit iPhone 13 and 320 px screenshots. List every file you created or changed, and any file that is now unused (you cannot delete files).
```

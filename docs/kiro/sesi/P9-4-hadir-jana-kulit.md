# P9-4 — Hadir task 1: app generated, shared app shell moved to `@rangka/aplikasi/kulit`

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T14:15:35Z → 14:49:45Z (rc 0, background run; the `stop` hook finished at 14:50:39Z)
- **Kiro session:** `~/.kiro/sessions/cli/74357b9a-2848-49b0-9d50-67674338a186` (`scripts/kiro-sesi.sh "Task P9-4"` before `/usage`)
- **Credits:** **14.72** (`/usage` kiroween-26: 431.89 → 446.61 of 4000)
- **Kiro features used:** spec-driven task (`.kiro/specs/hadir/tasks.md` task 1, which Kiro ticked and rewrote), custom agent
  `rangka`; agent hooks — `postToolUse` ran on 68 writes (`vitest apps/hadir: problems` on the first Hadir wrappers, before
  `apps/hadir/vitest.config.ts` existed; `vitest packages/penjana: problems` on `penjana.test.mjs`, which caught the new
  "uses the shared shell and does not generate its own stylesheet" test failing while the old `.templat` still existed;
  several `vitest apps/tempah: problems` were 60 s timeouts of the DB property test P12 while many hook runs overlapped — the
  orchestrator's single run is green), `stop` hook `i18n: OK`, `typecheck: OK`; allow-listed shell (`pnpm install`,
  `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`, `pnpm -s vitest run …`; `cat` and
  `pnpm exec biome check --write` were denied as not allow-listed).
- **Why:** after generating `apps/hadir`, `pagar semak` failed: five generator files (`aplikasi.module.css`, `[locale]/layout.tsx`,
  `[locale]/not-found.tsx`, `app/not-found.tsx`, `kerangka/TogolBahasaApp.tsx`) were byte-identical in Tempah and Hadir.
- **Prompt (summary; full text in the session transcript):** implement Hadir task 1 and remove the duplication by moving the shell
  into `packages/aplikasi/src/kulit/` (`LayoutLokaliti`, metadata and static-params helpers, `TiadaLokaliti`, `TiadaAkar`, a
  shared `TogolBahasaApp` with a pure, unit-tested path helper, stylesheet moved verbatim); make the files in both apps and in
  `packages/penjana/templat/` thin; point every Tempah and mcp-rangka import of `aplikasi.module.css` at
  `@rangka/aplikasi/kulit.module.css`; add Hadir's dependencies (Tempah versions, no `uqr`/`csv-parse`/`jsqr`), `test` script,
  `vitest.config.ts` and a first shape test; move `db:jana`/`seed` to tasks 6 and 14; run typecheck, lint, i18n, vitest.
- **Files written by Kiro:** `packages/aplikasi/src/kulit/{kulit.module.css,laluan.ts,laluan.test.ts,LayoutLokaliti.tsx,TiadaLokaliti.tsx,TiadaAkar.tsx,TogolBahasaApp.tsx,index.ts}`,
  `packages/aplikasi/package.json` (exports `./kulit`, `./kulit/togol`, `./kulit.module.css`); in both apps
  `src/app/[locale]/layout.tsx`, `[locale]/not-found.tsx`, `[locale]/page.tsx`, `src/app/not-found.tsx`, `src/kerangka/TogolBahasaApp.tsx`;
  Tempah imports in 10 files (`masuk`, `o/[slug]` pages and layout, `PanelTiadaAkses`, `PanelTidakTersedia`);
  `apps/hadir/package.json`, `vitest.config.ts`, `src/konfig.test.ts`; templates `packages/penjana/templat/src/app/[locale]/{layout,not-found,page}.tsx.templat`,
  `src/app/not-found.tsx.templat`, `src/kerangka/TogolBahasaApp.tsx.templat`; `packages/penjana/src/penjana.test.mjs`;
  `packages/mcp-rangka/src/alat/templatSkrin.ts`, `ciptaSkrin.test.ts`, `README.md`; `.kiro/specs/hadir/tasks.md`.
- **Edited by Claude Code (orchestrator):** ran `pnpm rangka baharu hadir --tajuk-ms Hadir --tajuk-en Hadir` (21 template files)
  and `pnpm install` before the session; deleted the three files Kiro cannot delete (`apps/tempah` and `apps/hadir`
  `src/app/[locale]/aplikasi.module.css`, `packages/penjana/templat/src/app/[locale]/aplikasi.module.css.templat`); added
  `"apps/hadir"` to root `vitest.config.ts`; one line in `.kiro/specs/tempah/design.md` (file map now names the shared shell,
  as Kiro reported); D37, this log, `kredit.tsv`. No product code.

## Checks run by Claude Code (orchestrator), Node 22.23.5
- **Before:** `pagar semak` → `pagar GAGAL`, 10 `BAHARU pendua` lines (the five files in each app). **After:** `pagar LULUS`.
- Vitest: Tempah + Laman 59 files 715/715; aplikasi, penjana, mcp-rangka, Hadir, ui, teras 48 files 344/344. `pnpm -s typecheck`
  rc 0, `biome check apps packages` 372 files clean (`pnpm -s lint` only reports untracked Lighthouse JSON under `state/`),
  `semak-i18n` 5 pairs, 0 problems.
- `next dev`: Hadir :3102 `/ms` 200, `/en` 200, `/ms/tiada-x` 404; Tempah :3106 `/ms/masuk` 200; every html element has the
  Bricolage + Atkinson variables, so `next/font` compiled from the package.
- WebKit iPhone 13 and 320×640 (12 page loads): `scrollWidth == clientWidth` everywhere, headings in Bricolage Grotesque, toggle
  links `/ms` ↔ `/en` (Tempah `/ms/masuk` ↔ `/en/masuk`). Tempah `e2e/tempah-bar-geometri.py` 22/22, `--aliran staf` 12/12, e2e rows removed.
- Known, not new: the dev overlay reports a hydration attribute warning on the root 404 (`lang` and body class on Next's default
  layout); the same warning with the old `aplikasi-module__…__korpus` class is in a P7-2 Tempah dev log.

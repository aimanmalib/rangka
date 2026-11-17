# P7-1 — Tempah task 14: shared session glue and sign-in form in `@rangka/aplikasi`

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-17T16:01:42Z → 2026-11-17T16:12:18Z
- **Kiro session:** `~/.kiro/sessions/cli/93c92ccd-a06e-4c14-a7dd-d88790b03534`
- **Credits:** **9.67** (`/usage` kiroween-26: 209.20 → 218.87 of 4000)
- **Kiro features used:** spec-driven task (task 14 ticked by Kiro), custom agent `rangka`, agent hooks (`postToolUse` ran the vitest projects
  of `packages/aplikasi` and `apps/laman` after each write, `stop` ran i18n + typecheck: both OK; hook log 187 lines), allow-listed shell.
- **Files written by Kiro:**
  - New: `packages/aplikasi/src/pelayan.ts` + `pelayan.test.ts` (8 tests), `packages/aplikasi/src/masuk/{BorangMasuk.tsx,index.ts,semakMasuk.ts,
    semakMasuk.test.ts,sasaran.ts,sasaran.test.ts,masuk.module.css,borang.module.css}`.
  - Changed: `packages/aplikasi/{package.json,tsconfig.json}`, `packages/teras/mesej/{ms,en}.json` (namespace `masuk` moved in),
    `apps/laman/mesej/{ms,en}.json`, `apps/laman/{package.json,next.config.ts}`, `apps/laman/src/i18n/request.ts`,
    `apps/laman/src/lib/{pelayan,konteksOrg}.ts`, `apps/laman/src/app/[locale]/masuk/{page.tsx,masuk.module.css}`,
    `apps/laman/src/app/[locale]/o/[slug]/tetapan/tetapan.module.css`, `pnpm-lock.yaml`, `.kiro/specs/tempah/tasks.md`.
- **Edited by Claude Code (orchestrator):** `git rm` of the six laman files Kiro listed as unused (Kiro cannot delete files):
  `apps/laman/src/lib/{semakMasuk,sasaran}{,.test}.ts`, `apps/laman/src/app/[locale]/masuk/BorangMasuk.tsx`,
  `apps/laman/src/app/[locale]/borang.module.css`. This log, `kredit.tsv` and D20 in `docs/02-DECISIONS.md`.

## What Kiro reported
- Laman's i18n request config already loaded the core messages but with a shallow spread; it now uses `gabungMesej` like Tempah.
- The moved form CSS keeps two raw hover colours (`#2a5249`, `#1a2a25`) that were already in laman. Kiro moved them unchanged, so the
  look stays the same. They should become tokens later.

## Checks run by Claude Code (orchestrator)
- After the `git rm`: `vitest --project laman --project @rangka/aplikasi`: 11 files, 127 passed. Typecheck, lint and `semak-i18n` (0 problems) clean.
- `next dev` (laman, port 3105, scratch DB): `/ms/masuk` returned 200. `/ms/o/sk-cempaka-biru` returned 307 to `/ms/masuk?ke=%2Fms%2Fo%2Fsk-cempaka-biru`.
  `POST /api/auth/sign-in/email` (seed staf user) returned 200 and set `laman.session_token`; the org page then returned 200.

## Prompt

```text
Task P7-1 (Rangka): implement task 14 of `.kiro/specs/tempah/tasks.md` — move the shared server/session glue and the sign-in form out of `apps/laman` into the shared package `packages/aplikasi` (`@rangka/aplikasi`), so `apps/tempah` can use the same code in task 15. Laman's behaviour must not change (same cookie name "laman", same redirects, same texts, same tests passing). Read design.md "Decisions the owner should know" no. 6 and the "Layout" section. Do not implement task 15 yet.

What to build:
1. `packages/aplikasi/src/pelayan.ts`, exported as a NEW subpath `@rangka/aplikasi/pelayan` (server-only; keep it out of `index.ts` so client code and next.config never pull it in). One factory, e.g. `ciptaPelayan({ namaKuki, bukaDb, urlAsasLalai })`, where `bukaDb: () => Promise<Db>` is supplied by the app (laman: `sambungDb` + teras `migrasiDb`; tempah later: its own `sediaDb`). It returns `{ dapatDb, dapatAuth, sesiSemasa, muatKonteksOrg }` with exactly the semantics of today's `apps/laman/src/lib/pelayan.ts` and `konteksOrg.ts`: lazy singletons (a failed DB open must let the next call retry), `BETTER_AUTH_SECRET` required when NODE_ENV=production with the same dev-only fallback otherwise, `BETTER_AUTH_URL` env first then the app-supplied default, `muatKonteksOrg` wrapped in React `cache()` returning the same `KonteksOrg` union (`belum-masuk | tiada-org | tiada-akses | ok`). Export the `KonteksOrg`, `PenggunaSesi`, `OrgRingkas` types.
2. `packages/aplikasi/src/masuk/`: the client sign-in form (`BorangMasuk.tsx`, "use client") with its CSS module, plus the pure helpers `semakMasuk` (field validation) and `sasaranSelamat` (safe `?ke=` redirect target), exported as subpath `@rangka/aplikasi/masuk`. Move the unit tests of those helpers into the package (same assertions). The form must not import anything from an app (`@/…`); everything it needs comes in as props or from next-intl. Keep the form's texts in the `masuk` message namespace, and MOVE that namespace from `apps/laman/mesej/{ms,en}.json` into the shared core messages `packages/teras/mesej/{ms,en}.json` (apps merge core + app messages with `gabungMesej`), so both apps get it without a copy. Check that laman's i18n request config merges core messages; if it does not, make it do so.
3. Laman becomes a thin consumer: `apps/laman/src/lib/pelayan.ts` keeps only its app-specific part (repo root/migration folder resolution, `bukaDb`, and the one `ciptaPelayan({ namaKuki: "laman", … })` call) and re-exports `dapatDb/dapatAuth/sesiSemasa`; `apps/laman/src/lib/konteksOrg.ts` re-exports `muatKonteksOrg` and the types (so existing imports keep working); the laman masuk page imports `BorangMasuk` from `@rangka/aplikasi/masuk`. The page wrapper styles (`.halaman`, `.tajuk`, `.kotak`) stay in laman; form styles move with the form. Update every laman import of `@/lib/semakMasuk` and `@/lib/sasaran` to the package.
4. `packages/aplikasi/package.json`: add the `./pelayan` and `./masuk` exports and the dependencies they need (`better-auth` 1.7.14 exactly like laman, `react`/`next` as in the other packages), then run `pnpm install`. Make sure `next.config` of laman transpiles the package if it is not already covered (check how `@rangka/ui` CSS modules are handled and do the same).
5. You cannot delete or rename files. At the end LIST the old laman files that are now unused (expected: `src/lib/semakMasuk.ts`, `src/lib/semakMasuk.test.ts`, `src/lib/sasaran.ts`, `src/lib/sasaran.test.ts`, `src/app/[locale]/masuk/BorangMasuk.tsx`, and any CSS no longer used) — the orchestrator removes them with git. Do not leave two copies of the same code in your own new files (the duplicate-code gate fails on copies).

Rules: no hard-coded values that belong in config; comments BM/EN like the existing files; files under 300 lines; Biome style. Add a unit test for the factory that does not need Next (e.g. that `dapatDb` retries after a failed `bukaDb`, and that the auth secret rule holds) — mock `next/headers` if needed.

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm install` after editing package.json, then `pnpm -s vitest run --project laman`, `pnpm -s vitest run --project @rangka/aplikasi` (or the project name the package's vitest config uses), `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`; fix until all pass. Tick task 14 in `tasks.md` when they pass. List every file you created or changed.
```

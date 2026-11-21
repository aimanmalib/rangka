# P11b-17…P11b-19 — Demo spec task 14: the start route mounted in Tempah and Hadir, expired tenants not found (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Runs (UTC):** P11b-17 2026-11-21T02:28:39Z → 02:34:05Z, rc 0 (background run); P11b-18 02:56:48Z → 02:58:27Z, rc 0; P11b-19 03:34:48Z → 03:36:25Z, rc 0.
- **Kiro sessions:** `~/.kiro/sessions/cli/198f8cfd-7fb5-4c6d-afda-ce455873a83b` (`scripts/kiro-sesi.sh "Task P11b-17"`),
  `61498a8a-5bde-41ae-8b91-96186980d433` (`"Task P11b-18"`), `5582d99f-aa42-4e3b-8354-31a7b9020aee` (`"Task P11b-19"`).
- **Credits:** **12.73** for the three sessions (`/usage` kiroween-26: 1333.63 before → 1346.36 after, of 4000).
- **Kiro features used:** spec-driven tasks (task 14 of `.kiro/specs/demo/tasks.md` ticked by Kiro), custom agent `rangka` with its
  steering, agent hooks `postToolUse` (typecheck, i18n, vitest of the touched package) + `stop`. Shell calls of the agent are refused
  in non-interactive mode (P11b-18 tried `tsc` and `biome`: denied); the orchestrator ran every check below and fed the result back.
- **Prompts (summary; full text in the transcripts):**
  - P11b-17: task 14 only. Route `app/api/demo/mula/route.ts` in both apps: `POST` = `pengendaliMula` with the settings read on every
    request, `urlAsas` = the app's `urlAsasAplikasi()`, `peer` = `peerDariXff(x-forwarded-for)`; every other method gets the
    handler's own 405; `force-dynamic`; both `Set-Cookie` values kept. Registrations in `lib/pelayan.ts`. An expired demo tenant is
    not found in the shared layout path (from the DB marker, never the slug). The shared code and test body go in `@rangka/aplikasi`
    so the duplicate gate stays green. Tests on the real app DB with the real seed.
  - P11b-18: the orchestrator's `tsc` of `packages/aplikasi` failed (`laluanUjian.ts` imported `drizzle-orm`, not a dependency of
    aplikasi; resolved only by hoisting at run time). Move the row lookups into a teras test helper; keep the assertions.
  - P11b-19: the orchestrator's live check (`next dev`, curl) showed `Cache-Control: private, no-cache, no-transform` on the route:
    the app config headers (`pengepalaHttp`, `cacheHtml`) overwrite the handler's `no-store`. Add `/api/demo/mula` to
    `pengepala.tanpaSimpan` of both `konfig.json` and a shared regression test (`ujiPengepalaMula`).
- **Files written by Kiro:** `packages/aplikasi/src/demo/{laluan.ts,laluanUjian.ts,pelayan.ts}`, `packages/aplikasi/src/konteksOrg.ts`
  (the DB part of `muatKonteksOrg`: unknown slug and expired demo tenant both give `tiada-org` → `notFound()`),
  `packages/aplikasi/src/pelayan.ts`, `packages/aplikasi/package.json` (export `./demo/ujian`), `packages/teras/src/demo/mulaDb.ts`
  (`tenanDemoLuput`), `packages/teras/src/pelayan.ts`, `packages/teras/src/demo/ujian/{carianLaluan.ts,index.ts}`,
  `apps/{tempah,hadir}/src/app/api/demo/mula/route.ts`, `apps/{tempah,hadir}/src/lib/pelayan.ts` (`tetapanDemoAplikasi()`),
  `apps/{tempah,hadir}/src/demo/laluan.test.ts` (the body is shared), `apps/{tempah,hadir}/konfig.json` (`tanpaSimpan` entry, P11b-19),
  `.kiro/specs/demo/tasks.md`.
- **Edited by Claude Code (orchestrator):** `biome check --write --unsafe` on `laluanUjian.ts` (removed one unused import left by
  P11b-18); the prompts, this log, `kredit.tsv`, D84. No product or test logic was edited by hand.
- **Checks run by the orchestrator:**
  - P11b-17: vitest aplikasi (pelayan, keputusanLayout, demo/*) 138/138, Tempah `src/demo/laluan.test.ts` 9/9, Hadir 9/9, pagar
    LULUS; `tsc` aplikasi FAILED (`TS2307 drizzle-orm`) → P11b-18.
  - P11b-18: `tsc` aplikasi + teras + Tempah + Hadir rc 0; Tempah 9/9, Hadir 9/9; biome clean after the import fix; pagar LULUS;
    `legasi semak --lintas` LULUS on the Hadir files and the shared route and layout files.
  - Sabotage: `tenanDemoLuput` forced to `false` → Tempah route test 1 failed / 8 passed ("expired: not found for that same user,
    cookie still held"); restored.
  - P11b-19: Tempah 10/10, Hadir 10/10; tsc aplikasi + Tempah + Hadir rc 0; sabotage (entry removed from Tempah `konfig.json`)
    → 1 failed / 9 passed; restored. Live `next dev` Tempah :3106 and Hadir :3102: `GET` → 405 `allow: POST`, `X-Robots-Tag:
    noindex`, `Cache-Control: no-store`; foreign-Origin `POST` → 403 `no-store`; nothing created (demo off in dev, no secret).
  - Local gate `bash scripts/gerbang-ujian.sh` rc 0 (vitest 2319/2319) after P11b-18; not re-run by hand after P11b-19 (targeted tests above; the runner gate runs the full suite).
- **Kiro's interpretations (kept):**
  1. The route module is a shared `laluanMula(...)`; each app file only wires its own `lib/pelayan`. The two route files are
     byte-identical wiring (≈ 10 lines); pagar does not count them as a duplicate block.
  2. Every method other than POST goes to the same handler, which answers 405 with `Allow: POST` before reading anything.
  3. (Orchestrator's reading of the code, not stated by Kiro.) The expiry is checked only when a session exists (`muatKonteksOrg` runs after sign-in); a visitor without a session is sent to
     sign-in as for any org, and sees not-found after signing in.
  4. The template organisation is never "expired" (it has no `demo_organisasi` row); the test moves the clock 10 years ahead to show it.

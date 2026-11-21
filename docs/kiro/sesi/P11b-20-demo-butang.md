# P11b-20…P11b-23 — Demo spec task 15: demo buttons on the Tempah and Hadir sign-in pages; a teras barrel that crashed `next dev` (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Runs (UTC):** P11b-20 2026-11-21T03:57:11Z → 04:02:20Z, rc 0 (background run); P11b-21 04:08:17Z → 04:12:03Z, rc 0;
  P11b-22 04:31:10Z → 04:32:21Z, rc 0; P11b-23 04:33:19Z → 04:36:42Z, rc 0.
- **Kiro sessions:** `~/.kiro/sessions/cli/264dc162-64ba-4b31-aa66-72df7628007b` (`scripts/kiro-sesi.sh "Task P11b-20"`),
  `4df15bb2-d2e5-4594-92e7-ca8c887b7420` (`"Task P11b-21"`), `e7ce4d8f-5189-4333-8b4c-8f5ec1c528bb` (`"Task P11b-22"`),
  `806f9df4-7e46-442c-8d71-5ee712d9f397` (`"Task P11b-23"`).
- **Credits:** **12.95** for the four sessions (`/usage` kiroween-26: 1346.36 before → 1359.31 after, of 4000).
- **Kiro features used:** spec-driven tasks (task 15 of `.kiro/specs/demo/tasks.md`), custom agent `rangka` with its steering,
  agent hooks `postToolUse` (typecheck, i18n, vitest of the touched package) + `stop`. The agent's shell is refused in
  non-interactive mode, so Kiro ran no test itself; the orchestrator ran every check below and fed results back. Local gate `bash scripts/gerbang-ujian.sh` rc 0 (vitest 2389/2389).
  The hook's vitest runs reported DB-test TIMEOUTS (5–120 s limits, host load 20–35) in `auth.test.ts`, `mulaHad.test.ts` and the D4
  sweep property; run directly afterwards they pass (below).
- **Prompts (summary; full text in the transcripts):**
  - P11b-20: task 15 only. Messages `demo.*` + `ralat.demo.{mati,had,penuh,gagal}` (ms + en); pure `keadaanDemo` (reads `?demo=` and
    `minit`); client `ButangDemo` = one `<form method="post" action="/api/demo/mula">` per configured button with hidden `lokal` and
    `butang` (the submit button has no name, so disabling it on submit cannot drop the field), busy state + all demo buttons
    disabled after the first press, reset on bfcache `pageshow`; tokens only, ≥ 44 px; `BorangMasuk` gets an optional `demo` prop
    (absent in laman) and puts the block above the password form with `?demo=1` or an error code, below otherwise, never nested;
    the Tempah and Hadir sign-in pages read the settings per request (`await connection()`) through `propsDemo` (no secret, no roles
    to the client); render tests with the real messages.
  - P11b-21: `ButangDemo.test.tsx` could not load `react-dom/server` (not a dependency of aplikasi) → devDependencies `react-dom`
    19.2.3 + `@types/react-dom` 19.2.2 (pins of `packages/ui`); messages imported through `@rangka/teras/mesej/*`; the display
    constant `60` for a `had` URL without `minit` replaced by the settings' `had.tetingkapMinit` passed through `propsDemo`.
  - P11b-22: the orchestrator's live `next dev` check of Tempah: `/ms/masuk` AND every org page `/ms/o/<slug>` answered 500 —
    `packages/teras/src/pelayan.ts` re-exported `semaiTerasPenuh`, whose module calls `fileURLToPath(new URL(…, import.meta.url))`
    at load; Turbopack rewrites `import.meta.url`, so evaluation throws. Present since P11b-9/P11b-11 (the route handler of P11b-17
    was not affected). Fix: the re-export moves to the test/tools subpath `@rangka/teras/ujian/demo`; guard test
    `pelayan.bundel.test.ts` walks the relative imports of `pelayan.ts` and `index.ts` and fails on any module that reads
    `import.meta.url`.
  - P11b-23: the guard flagged `db/sambung.ts`, which only mentions `import.meta.url` in a comment → strip comments before the search,
    with a unit case.
- **Files written by Kiro:** `packages/teras/mesej/{ms,en}.json`, `packages/aplikasi/src/masuk/{ButangDemo.tsx,ButangDemo.test.tsx,
  demo.module.css,keadaanDemo.ts,keadaanDemo.test.ts,BorangMasuk.tsx,masuk.module.css,index.ts}`,
  `packages/aplikasi/src/demo/{propsDemo.ts,propsDemo.test.ts,index.ts,mulaUjian.ts}`, `packages/aplikasi/package.json`,
  `apps/{tempah,hadir}/src/app/[locale]/masuk/page.tsx`, `packages/teras/src/pelayan.ts`, `packages/teras/src/demo/ujian/index.ts`,
  `packages/teras/src/pelayan.bundel.test.ts`.
- **Edited by Claude Code (orchestrator):** `pnpm install --offline` (lockfile: the two devDependencies); `biome check --write` on
  `ButangDemo.test.tsx` and `demo/ujian/index.ts` (import order only); removed `export` from the helper `buangKomen` in
  `pelayan.bundel.test.ts` (biome `noExportsInTest`); ticked task 15 in `tasks.md` (Kiro left it unticked because it could not run
  the tests); the prompts, this log, `kredit.tsv`, D85. No product or test logic was edited by hand.
- **Checks run by the orchestrator:**
  - `pnpm semak-i18n` 0 problems; tsc rc 0 teras + aplikasi + Tempah + Hadir; biome clean on every changed file; pagar LULUS;
    `legasi semak --lintas` LULUS on the Hadir sign-in page.
  - vitest aplikasi `src/masuk` + `src/demo` 183/183 (render tests: off, on, above/below, each error in ms and en, unknown code,
    `had` without `minit`); `auth.test.ts` 25/25; teras `pelayan.bundel.test.ts` 4/4.
  - Sabotage: the old `semaiTerasPenuh` re-export put back in `pelayan.ts` → guard red (`pelayan.ts -> demo/semaiTeras.ts`); restored.
  - Live, Tempah `next dev` :3106 on a throwaway copy of the demo DB (seed + `demo:set-semula`, deleted afterwards), demo on with a
    generated secret: before P11b-22 `/ms/masuk` and `/ms/o/sk-cempaka-biru` 500 (39 identical errors in the dev log); after: 200 / 307.
  - WebKit (`state/tangkap/p1120.py` via `ujian-pelayar.sh`), iPhone 13 and 320×640: `/ms/masuk?demo=1`, `/en/masuk`,
    `/ms/masuk?demo=had&minit=12`, `/en/masuk?demo=penuh` — no horizontal overflow (390/390, 320/320), buttons 44 px, block above the
    password form except `/en/masuk`, alert text only for the error URLs ("… 12 minit."). A real press of "Cuba sebagai guru"
    pressed twice: the second press refused (button disabled), one tenant created, landed on `/ms/o/demo-…` in 6.6 s. rc 0.
    The first run counted Next's empty route announcer (`role="alert"`) as an alert; the script now ignores empty alerts.
- **Kiro's interpretations (kept):**
  1. `ButangDemo` takes `diAtas` so the "atau" line sits on the side facing the password form (`aria-hidden`).
  2. An error code in the URL also puts the block on top: the visitor came from a demo attempt.
  3. The key is `demo.terangan` (the design text says `penerangan`).

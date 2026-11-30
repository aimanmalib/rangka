# J1-6 — One canonical demo entry URL: the home-page "Sign in" link opens `/masuk?demo=1` (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-11-30T23:36:50Z → 23:48:57Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/c0ca1eca-49c9-42a5-b77c-d49538a28573` (`scripts/kiro-sesi.sh "Task J1-6 — one canonical"`).
- **Credits:** **2.09** metered in the session file (6 entries). `/usage` after: kiroween-26 **1601.56**/4000 (1599.47 + 2.09).
- **Kiro features used:** custom agent `rangka`; `postToolUse` hook (vitest of `packages/aplikasi`, `apps/tempah`, `apps/hadir` after each
  write; 0 assertion failures, 12 `Test timed out` lines from parallel runs on the loaded host); allow-listed vitest + typecheck.
- **Why:** the laman CTAs open `<app>/<lang>/masuk?demo=1`; the app home pages linked "Sign in" to plain `/masuk`. Since J1-1 both
  show the same page (demo block on top), so one URL for every public way in keeps links, shares and checks consistent. It is also what
  the project's mechanical gate looks for on the home pages (`demo=1` in the HTML), which the POST demo buttons alone do not contain.
- **Prompt (summary):** the home-page sign-in href = `/masuk?demo=1` from one exported constant next to `keadaanDemo.ts`; update the
  render test. Full prompt: `state/kiro/J1-6-prompt.txt` (git-ignored).
- **Files written by Kiro:** `packages/aplikasi/src/masuk/keadaanDemo.ts` (`laluanMasukDemo`), `packages/aplikasi/src/masuk/index.ts`,
  `apps/tempah/src/app/[locale]/page.tsx`, `apps/hadir/src/app/[locale]/page.tsx`, `packages/aplikasi/src/kulit/RumahAplikasi.test.tsx`.
- **Checks:** Kiro: `pnpm -s vitest run packages/aplikasi/src/kulit packages/aplikasi/src/masuk` 8 files / 98 tests passed;
  `pnpm -s typecheck` passed. Orchestrator: `pagar semak` LULUS.

## Edited by Claude Code (orchestrator)

- The prompt, this log, the `kredit.tsv` row, one line in D103.
- After J1-6 the orchestrator ran `pnpm xray:jana` (generated output only, as in `140957a`): `packages/aplikasi/src/xray/peratus.json`
  (skeleton and app line counts after J1) and `asal-usul.json` (the J1 Kiro sessions now listed). The remote gate's X-ray freshness
  test (`scripts/peratus-rangka.test.mjs`) had failed on the stale counts.

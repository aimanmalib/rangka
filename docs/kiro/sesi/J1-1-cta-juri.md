# J1-1 — Judges' first minute: "Try" buttons on the laman hero, the Tempah and Hadir home pages, demo block on top (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set.
- **Run (UTC):** 2026-11-30T20:33:25Z → 20:36:30Z, rc 0. A first start at about 20:31Z was stopped by the orchestrator within a
  minute because its shell had Node 26 at the front of `PATH` (the repo pins Node 22); that start left an empty session
  (`2214f9f9-…`, no turn, no file written) and was restarted with Node 22.
- **Kiro session:** `~/.kiro/sessions/cli/5a9a48bd-288b-424f-8685-e8cacaea02f1` (`scripts/kiro-sesi.sh "Task J1-1"`).
- **Credits:** **6.33** metered in the session file (16 metering entries, `metering_usage` of every turn). `/usage` before:
  kiroween-26 1556.80/4000; the `/usage` after both J1 sessions is in the J1-2 log.
- **Kiro features used:** custom agent `rangka` (steering, specs and `docs/REKA.md` as resources); `agentSpawn`, `postToolUse` and
  `stop` hooks. `postToolUse` output (`KAIT_LOG`, 11 lines) shows it caught a real gap: after Kiro wrote `apps/laman/mesej/en.json`
  the hook printed `[kait] semak-i18n: 6 pasangan, 2 masalah ditemui` — `laman.cuba.tempah` and `laman.cuba.hadir` missing in
  `ms.json`; Kiro's next write added them and the hook printed `i18n: OK`. Vitest of `apps/laman` ran after each laman write: OK.
- **Shell:** Kiro's four check commands (`pnpm -s vitest run …`, `pnpm -s typecheck`, `node scripts/semak-i18n.mjs`,
  `pnpm -s lint`) were refused by the headless permission check because Kiro appended `2>&1 | tail -n`, which no longer
  matches the agent's allow-list. Kiro reported that and stopped; the orchestrator ran the checks (below). The J1-2 prompt tells
  Kiro to run the allow-listed commands bare.
- **Why:** measured on the live demo on 30 Nov (`e2e/laluan_juri.py` control run below): the two hero buttons of
  `rangka.sasateguh.com` led to the laman's own e-mail + password page, the Tempah and Hadir home pages had no demo button, and on
  `/masuk` without `?demo=1` the demo block sat under the password form.
- **Prompt (summary):** hero buttons = one "Try <app>" link per ready demo of `apps/laman/konfig.json` (`urlDemoLaman`, first one
  accent, others outlined, `data-cta=<kunci>`), "Sign in" in the header only, the components link as a quiet text link; new
  message keys `laman.cuba.<kunci>` in BM and EN; `keadaanDemo` puts the demo block above the form always; Tempah and Hadir home
  pages show the existing demo buttons (settings read per request) and a plain sign-in link; `ButangDemo` gets `pemisah?: boolean`;
  Tempah's home link to the template organisation is removed. Full prompt: `state/kiro/J1-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `apps/laman/src/app/[locale]/page.tsx`, `apps/laman/src/app/[locale]/laman.module.css`
  (`.pautanSenyap`, existing tokens), `apps/laman/mesej/{en,ms}.json`, `packages/aplikasi/src/masuk/keadaanDemo.ts` + test,
  `packages/aplikasi/src/masuk/ButangDemo.tsx` + test, `apps/tempah/src/app/[locale]/page.tsx`,
  `apps/hadir/src/app/[locale]/page.tsx`, `apps/tempah/mesej/{en,ms}.json` (`tempah.utama.pautan` removed, no other user).
- **Rules Kiro chose (from its report):** the hero links are plain `<a>` (another origin); the home-page sign-in link reuses the
  root key `masuk.tajuk` and the shell's `pautan` style (no new key); `ralat`/`minit` are `null` on home pages (the start route
  sends errors back to `/masuk`); `BorangMasuk`'s `diAtas` branches are left in place (now always true).
- **Checks run by the orchestrator:** `pnpm -s vitest run packages/aplikasi/src/masuk apps/laman/src apps/tempah/src/app
  apps/hadir/src/app` → 195 passed, **1 failed**: Kiro's new test "pemisah={false} hides the separator line" asserted that the bare
  word "or" is absent from the whole block, which also matches other English words — a false failure. Sent back to Kiro as item F of
  Task J1-2 (fixed there; see the J1-2 log).

## Edited by Claude Code (orchestrator)

- `e2e/laluan_juri.py` (new): the judges' first-minute check (WebKit iPhone 13 + 1440, BM + EN; laman CTA → `/masuk?demo=1` →
  "Try as admin" → grid with ≥ 3 bookings, one pending; home-page demo buttons; demo block above the form; `--sabtu` mode for the
  test clock; `--db` mode checks `pnpm demo:set-semula` twice = same state).
- `e2e/jam_palsu.mjs` (new): test-only clock shim loaded with `NODE_OPTIONS=--import` into a local dev server; never imported by
  the apps or the images.
- This log, the `kredit.tsv` row, decision D103.
- **Control run** (before any J1 code, against the live demo built from `140957a` — product code identical to `bb4c292`):
  `python3 e2e/laluan_juri.py --laman https://rangka.sasateguh.com --tempah https://tempah-rangka.sasateguh.com --hadir
  https://hadir-rangka.sasateguh.com` → `masa 365 s · 32 semakan · 28 gagal`, `rc=1` (no `data-cta` hero links, a sign-in button in
  the hero, `(d) tempah rumah: butang demo {"admin": 0, "guru": 0}`, `(e) tempah /masuk: demo di atas borang {"blok": 617,
  "emel": 324}`).

# P11b-11 + P11b-12 — Demo spec tasks 10–11: public sign-up closed and the start rate limit (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Runs (UTC):** P11b-11 2026-11-21T00:49:44Z → 2026-11-21T01:02:35Z, rc 0 (background run); P11b-12 2026-11-21T01:11:37Z → 2026-11-21T01:12:30Z, rc 0.
- **Kiro sessions:** `~/.kiro/sessions/cli/5e37a22c-b723-4f46-a60a-27e9b1f3940d` (`scripts/kiro-sesi.sh "Task P11b-11"`),
  `~/.kiro/sessions/cli/99fb3e62-3218-4995-8fc3-3d0e80c7aad0` (`"Task P11b-12"`).
- **Credits:** **23.87** for the two sessions (`/usage` kiroween-26: 1268.70 before → 1292.57 after, of 4000).
- **Kiro features used:** spec-driven tasks (tasks 10–11 of `.kiro/specs/demo/tasks.md` ticked by Kiro), custom agent `rangka` with
  its steering, agent hooks `postToolUse` (typecheck, i18n, vitest of the touched package) + `stop`. Shell calls of the agent are
  refused in non-interactive mode; the orchestrator ran every check below. Parallel hook vitest runs were killed by PID while Kiro
  ran (more than two at once; host load 57–64).
- **Prompts (summary; full text in the transcripts):**
  - P11b-11: tasks 10 and 11 only. (10) `ciptaAuth` option `daftarAwam` → better-auth `disableSignUp`; the seed and fixtures use
    their own instance with `daftarAwam: true`; `pengendaliAuth(dapatAuth, { daftarAwam })` answers 403 JSON
    `ralat.demo.daftarTutup` + `no-store` for every POST under `/api/auth/sign-up` (normalised path) before better-auth and without
    reading the body, setting read per request from the demo settings; tests first (D7 property over bodies and path variants,
    seeded sign-in through the same handler, better-auth's option alone is not 403). (11) `demo/had.ts`: `kunciHad` (HMAC of
    app + address, 16 hex), window counter upsert, `ok`/`had {minit}`, one `demo.had` audit on the first refusal of a window,
    `semakPenuh` for the cap; tests first (D8 against an in-memory model, D10 cap and audit contents, two-connection file-DB test).
  - P11b-12: the orchestrator's run showed one self-contradicting assertion (the counter row must hold the key, the test said it
    must not); fix only that test: no address in the counter rows, neither address nor key in the audit.
- **Files written by Kiro:** `packages/teras/src/auth/{ciptaAuth.ts,auth.test.ts}`, `packages/teras/src/benih/{jalan.ts,benih.test.ts}`,
  `packages/teras/src/demo/{semaiTeras.ts,had.ts,hadMurni.ts,had.test.ts,had.property.test.ts,had.serentak.test.ts}`,
  `packages/teras/src/demo/ujian/{templat.ts,hadUjian.ts,index.ts}`, `packages/teras/src/ujian/failDuaSambungan.ts` (export
  `@rangka/teras/ujian/fail` in `packages/teras/package.json`), `packages/teras/src/pelayan.ts`, `packages/teras/mesej/{ms,en}.json`;
  `packages/aplikasi/src/{auth.ts,authUjian.ts,auth.test.ts,auth.property.test.ts,pelayan.ts,pelayan.test.ts}`,
  `packages/aplikasi/src/demo/{daftarAwam.ts,daftarAwam.test.ts,index.ts}`; `apps/{tempah,hadir,laman}/src/lib/pelayan.ts` and
  `apps/{tempah,hadir,laman}/src/app/api/auth/[...all]/route.ts`; `apps/hadir/src/ujian/dbFailUjian.ts` (now a thin wrapper over the
  teras helper, no copy); `.kiro/specs/demo/tasks.md`.
- **Edited by Claude Code (orchestrator):** `biome check --write` (formatting only, 4 files); the two prompts, this log,
  `kredit.tsv`, D82, sabotage script `state/kiro/sabotaj-P11b11.sh` (not committed). No product or test file was edited by hand.
- **Kiro's interpretations (kept):**
  - better-auth 1.7.14 with `disableSignUp` alone answers **400** `EMAIL_PASSWORD_SIGN_UP_DISABLED` (read in
    `dist/api/routes/sign-up.mjs`, asserted by `auth.test.ts`, which passes) — hence the 403 wrapper.
  - `disableSignUp` also blocks the server call `auth.api.signUpEmail`, so every seed/fixture instance passes `daftarAwam: true`.
  - "Read at request time": `daftarAwamDari(konfig)` validates the settings once at route module load (a bad config fails loudly)
    and returns a function the handler calls on every request; it ignores the demo secret, so a missing `RANGKA_DEMO_RAHSIA` turns
    the demo off but does not open sign-up (tested). Laman passes no konfig → defaults → sign-up off.
  - A path that cannot be percent-decoded is treated as a sign-up path (403, fail closed). GET is not intercepted.
  - `semakHad` takes `rahsiaPanjangMin` as a parameter (teras does not read aplikasi settings) and rejects a shorter secret
    without printing it; it does not delete old windows (the sweep does). `semakPenuh` accepts a `Db` or a transaction.

## Checks run by Claude Code (orchestrator), Node 22
- `tsc --noEmit` packages/teras, packages/aplikasi, apps/tempah, apps/hadir, apps/laman: rc 0 each. `biome check .`: clean after
  `--write`. `pagar semak`: LULUS. `legasi semak --lintas`: LULUS on the three changed Hadir files. `pnpm semak-i18n`: 5 pairs, 0 problems.
- vitest: aplikasi **196/196** (19 files); teras `src/demo src/mesej src/ujian` 162/163 → after P11b-12 `src/demo/had*` **15/15**;
  teras `src/auth src/benih src/demo/setSemula src/demo/bersih.test.ts` 54/55 (the same test) → green with it; Hadir
  `src/servis/serentak src/demo src/mesej` **31/31**; Tempah `src/demo` **10/10**.
- Sabotage controls (`state/kiro/sabotaj-P11b11.sh`, each file restored after): S1 wrapper never refuses → `src/auth*` 3/26 red;
  S2 no path normalisation → 8/26 red; S3 key without the app name → `src/demo/had*` 3/15 red; S4 audit on every refusal →
  3/15 red; S5 `ciptaAuth` always open → `src/auth` 1/16 red.
- `bash scripts/gerbang-ujian.sh` (Node 22): **rc 0** — lint, typecheck, vitest **2244/2244**, BM/EN keys.

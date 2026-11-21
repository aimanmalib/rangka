# P11b-13…P11b-16 — Demo spec tasks 12–13: demo session issuance and the shared start handler (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Runs (UTC):** P11b-13 2026-11-21T01:34:56Z → 01:50:49Z, rc 0 (background run); P11b-14 01:53:12Z → 01:54:00Z, rc 0;
  P11b-15 01:56:26Z → 01:57:15Z, rc 0; P11b-16 01:58:14Z → 01:58:58Z, rc 0.
- **Kiro sessions:** `~/.kiro/sessions/cli/c202ed6f-27c1-48bc-8679-9c41d11f1f41` (`scripts/kiro-sesi.sh "Task P11b-13"`),
  `7979dcc9-5f0f-41f5-b3d5-6da84ccf3ade` (`"Task P11b-14"`), `dacf32b1-6147-40c5-b1f0-7b78d895d5b9` (`"Task P11b-15"`),
  `faea2ae5-e817-4020-b4cb-9ad8b4b708d3` (`"Task P11b-16"`).
- **Credits:** **41.06** for the four sessions (`/usage` kiroween-26: 1292.57 before → 1333.63 after, of 4000).
- **Kiro features used:** spec-driven tasks (tasks 12–13 of `.kiro/specs/demo/tasks.md` ticked by Kiro), custom agent `rangka` with
  its steering, agent hooks `postToolUse` (typecheck, i18n, vitest of the touched package) + `stop`. Shell calls of the agent are
  refused in non-interactive mode; the orchestrator ran every check below and fed the results back (P11b-14…16). Parallel hook
  vitest runs were killed by PID while Kiro ran (more than two at once; host load 14–35).
- **Prompts (summary; full text in the transcripts):**
  - P11b-13: tasks 12 and 13 only. (12) spike in the pinned better-auth 1.7.14 `dist/`: does `internalAdapter.createSession`
    exist, where do the cookie name/attributes and the signing helper live; then `terbitSesiDemo` with expiry = min(normal length
    read from the context, tenant `tamat_pada`), fallback of the design if the internals are missing; tests first (cookie accepted
    by `getSession` of the same instance, refused by another cookie name or secret, expiry rows, attributes equal a normal sign-in).
    (13) `pengendaliMula` steps 0–6 of the design with the dependencies an app route will inject, every response `no-store` +
    `noindex`; the demo user must be the template's own `pentadbir@`/`staf@` copy, not the juri member; tests first with the real
    teras seed (Origin cases, 405, `?demo=mati|had|penuh|gagal`, D1, D5 incl. expired tenant and non-demo cookie, error rollback).
  - P11b-14: the orchestrator's run showed `sesi.test.ts` importing `drizzle-orm` (not a dependency of aplikasi) and the test
    helper `tetapanUji({}, undefined)` silently falling back to the valid secret (a JS default parameter) — fix only those tests.
  - P11b-15: three expiry tests read the session row created by the sign-up (`autoSignIn`) instead of the demo session — the
    test user must start with no session.
  - P11b-16: P11b-15 called `deleteSessions(userId)`, which takes an array of tokens in 1.7.14; use `deleteUserSessions(userId)`.
- **Spike result (Kiro, read in `node_modules/better-auth/dist/`):** primary path, no password fallback.
  - `db/internal-adapter.mjs`: `createSession(userId, dontRememberMe?, override?, overrideAll?, storageOptions?)`; a plain
    `override` is spread before the defaults (its `expiresAt` is lost), with `overrideAll = true` it is spread last, so
    `createSession(id, true, { expiresAt, createdAt, updatedAt }, true)` stores the capped expiry; the code checks the stored value.
  - `(await auth.$context)`: `authCookies.sessionToken` / `authCookies.dontRememberToken` (`{ name, attributes }`), `secret`,
    `sessionConfig.expiresIn` (7 days) and `updateAge` (`cookies/index.mjs`, `context/create-context.mjs`).
  - Signing: `makeSignature(value, secret)` exported from `better-auth/crypto`, the function better-call's `serializeSignedCookie`
    uses; value = `encodeURIComponent(token + "." + signature)`. `setSessionCookie` needs an endpoint context, so the
    `Set-Cookie` string is built from better-auth's own name, attributes and signature.
  - **Found:** `getSession` (`api/routes/session.mjs`) extends a session once `expiresAt - expiresIn + updateAge <= now`; a session
    capped at a ≤ 24 h tenant meets that on its first request and would be stretched to 7 days (breaks R4). better-auth skips the
    refresh when the signed `dont_remember` cookie is present, so the handler sets that cookie too, with the same `Max-Age`.
- **Files written by Kiro:** `packages/aplikasi/src/demo/{sesi.ts,sesi.test.ts,mula.ts,mulaHttp.ts,pelayan.ts,mulaUjian.ts,
  mula.test.ts,mulaHad.test.ts,mulaTenan.test.ts,mula.property.test.ts}`, `packages/aplikasi/package.json` (export
  `./demo/pelayan`), `packages/teras/src/demo/mulaDb.ts` (template lookup, live tenant lookup, demo user choice, `demo.mula` audit,
  new tenant in one transaction), `packages/teras/src/demo/{klon.ts,bersih.ts}` (bodies moved into `klonDalamTx`/`bersihLuputTx`
  so sweep, cap and clone share one transaction; `klonTenan`/`bersihLuput` unchanged in behaviour), `packages/teras/src/pelayan.ts`,
  `.kiro/specs/demo/tasks.md`.
- **Edited by Claude Code (orchestrator):** `biome check --write` (formatting only, 3 files); the prompts, this log, `kredit.tsv`,
  D83, sabotage script `state/kiro/sabotaj-P11b13.sh` (not committed). No product or test file was edited by hand.
- **Kiro's interpretations (kept):**
  1. DB queries of the start live in teras (`mulaDb.ts`); aplikasi has no `drizzle-orm` dependency and does HTTP + session only.
  2. Demo user = member with the role, first by `ahli.dicipta_pada` then user id, restricted to `demo_pengguna`. The clone keeps the
     template's times and the seed adds the juri last (seeded demo DB: pentadbir 1794924555967, juri 1794924557283 — each sign-up
     hashes a password, so ties do not occur). Tested with the real `semaiTerasPenuh` seed; the test asserts the template has more
     than one pentadbir so it cannot pass vacuously.
  3. Method before Origin: a GET with a foreign Origin answers 405; nothing is created either way.
  4. A failure after the tenant transaction commits (session creation) gives `?demo=gagal` and the tenant stays until it expires —
     better-auth writes through `db`, not the transaction.
  5. Switching button issues a new session for the other user and leaves the old session (it ends with the tenant).
  6. Tests use the teras `bahagianUji` (aplikasi cannot depend on an app package); the app parts keep their own clone tests.
  7. `lokal` is limited to the configured locales; the template lookup runs before the rate limit, so a missing template does not
     count as an attempt.

## Checks run by Claude Code (orchestrator), Node 22
- `biome check packages/aplikasi packages/teras`: clean after `--write`. `tsc --noEmit` packages/teras rc 0, packages/aplikasi rc 0
  (after P11b-14; before: TS2307 `drizzle-orm`). `pagar semak`: LULUS.
- vitest: aplikasi 92/93 + 1 suite not loading (P11b-13) → 250/253 (P11b-14) → 13 red (P11b-15) → **253/253** (P11b-16, 24 files);
  teras `src/demo src/benih` **171/171**; Tempah `src/demo` **10/10**; Hadir `src/demo` **18/18**.
- Sabotage controls (`state/kiro/sabotaj-P11b13.sh`, each file restored after): S1 Origin check always true → `mula*` 9/44 red;
  S2 expiry not capped by the tenant → `src/demo` 4/106 red; S3 no `dont_remember` cookie → `sesi.test.ts` 2/13 red; S4 demo user
  chosen last by creation (the juri copy) → 1/44 red; S5 expired tenant reused → 1/44 red.
- `bash scripts/gerbang-ujian.sh` (Node 22): **rc 0** — lint, typecheck, vitest **2301/2301**, BM/EN keys.

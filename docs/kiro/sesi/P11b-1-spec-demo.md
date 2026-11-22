# P11b-1 + P11b-2 — Spec `demo` (the 10-second demo): requirements, design, tasks (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** P11b-1 2026-11-20T20:22:32Z → 20:26:33Z, rc 0 (background run); P11b-2 20:27:13Z → 20:29:27Z, rc 0.
- **Kiro sessions:** `~/.kiro/sessions/cli/aa2c0e65-b959-4347-8643-256863c8f3b5` (`scripts/kiro-sesi.sh "Task P11b-1"`),
  `~/.kiro/sessions/cli/859ce164-5446-4b0b-9f5a-9f034fac4f7f` (`scripts/kiro-sesi.sh "Task P11b-2"`).
- **Credits:** **5.35** for both sessions together (`/usage` kiroween-26: 1164.58 before P11b-1 → 1169.93 after P11b-2, of 4000).
- **Kiro features used:** spec workflow (requirements with EARS criteria → design with `## Correctness properties` D1–D10 → tasks),
  custom agent `rangka` (steering + specs as resources), agent hook `postToolUse` (it found no check for spec files). Kiro ran no shell command.
- **Files written by Kiro:** `.kiro/specs/demo/requirements.md` (R1–R8, Out of scope, Build phases), `design.md` (data model
  `demo_templat`/`demo_organisasi`/`demo_pengguna`/`demo_had`, clone algorithm, expiry, trusted-proxy address, rate limit in the DB,
  sign-up off, D1–D10), `tasks.md` (tasks 1–19 in slices P11b-a…d).
- **Edited by Claude Code (orchestrator):** both prompts, this log, `kredit.tsv`, D78, and one phrase in `tasks.md` task 19
  ("GET route" → "POST-only route with Origin check", a leftover of the P11b-2 revision). No product or test code in this task.

## Prompt P11b-1 (summary)
Write the small spec for P11b of the plan: "Try as admin" / "Try as teacher" buttons, one private tenant per visitor cloned from the
fictional seed with times shifted, lifetime ≤ 24 h as a setting, rate limit per client IP where `cf-connecting-ip` is trusted only
from a trusted proxy peer, a cap on live tenants, public sign-up off by a setting, `pnpm demo:set-semula` idempotent, every limit in
config, audit without IPs, laman links without cross-domain cookies; same format as the Tempah/Hadir specs; build slices a–d.

## Prompt P11b-2 (orchestrator review, summary)
Kiro's first design used a `GET` start route so laman cards could be plain links. The orchestrator replaced it: a state-creating GET
is fired by link prefetch, chat/social previews and crawlers, each creating a tenant and spending the visitor's rate-limit budget.
Now: `POST /api/demo/mula` only (GET → 405), `Origin`/`Referer` must equal the app's origin (else 403), buttons are plain forms on the
sign-in page (busy state, no double submit), laman links to `/<lokal>/masuk?demo=1`. Also: the rate-limit hash key includes the app
name (each app its own budget) and uses a dedicated secret `RANGKA_DEMO_RAHSIA` instead of `BETTER_AUTH_SECRET`.

## Assumptions Kiro reported (to verify in the build tasks)
- Next route handlers cannot read the socket, so the TCP peer is the LAST `x-forwarded-for` entry, which traefik appends; correct only
  while the apps are reachable solely through traefik (to verify on the host in P12).
- better-auth `internalAdapter.createSession` + its cookie helper exist in the pinned version — task 12 is a spike with a fallback.
- better-auth `disableSignUp` alone may not answer 403 — the design adds a 403 wrapper; task 10 tests it.
- One tenant per app host (Tempah and Hadir clone only their own rows; a visitor of both hosts has two tenants).
- Template = the seeded `sk-cempaka-biru`; its seed time is stored once in `demo_templat`.
- Demo users have no `akaun` row (no password sign-in possible); audit rows hold no IP or hash.

## Checks run by Claude Code (orchestrator)
- `legasi semak --lintas --kandidat` on each of the three spec files: LULUS (18, 14 and 10 paragraphs × 21 blocked inventions, 0 matches).
- `legasi semak --ciptaan hk-2026-kiroween-2026 --kandidat` on each: LULUS.
- Orchestrator review of the first draft: decisions 1–8 of the prompt present; GET start route replaced (P11b-2, reason above);
  `grep GET` after P11b-2: only the "GET answers 405" lines remain (plus the task 19 leftover, fixed by hand).
- `bash scripts/gerbang-ujian.sh` (Node 22) after the spec commit `b5b9baa`: rc 0 (lint + typecheck + vitest + BM/EN keys, `semak-i18n` 0 problems); `pagar semak`: LULUS. No product code changed.

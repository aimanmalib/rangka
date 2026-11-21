# P11b-24 — Demo spec task 16: laman demo cards link to the app's sign-in page (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T05:25:05Z → 05:26:41Z, rc 0 (background run).
- **Kiro session:** `~/.kiro/sessions/cli/de6c39aa-1ed6-4f2e-be95-23c1ecc4cf83` (`scripts/kiro-sesi.sh "Task P11b-24"`).
- **Credits:** **2.38** (`/usage` kiroween-26: 1359.31 before → 1361.69 after, of 4000).
- **Kiro features used:** spec-driven tasks (task 16 of `.kiro/specs/demo/tasks.md`), custom agent `rangka` with its steering, agent
  hooks `postToolUse` (typecheck, i18n, vitest of the touched package) + `stop`. The agent's shell is refused in non-interactive mode;
  the orchestrator ran every check below. The hook's parallel vitest runs (7 at once) were stopped by PID after Kiro finished.
- **Prompt (summary; full text in the transcript):** task 16 only. Demo entries in `apps/laman/konfig.json` change from `url`
  (`https://<host>/en`, fixed English) to `urlAsas` (an https origin without a path, validated like `aplikasi.tempah.urlAsas`); pure
  `urlDemoLaman(demo, locale)` = `<urlAsas>/<locale>/masuk?demo=1`; `CubaDemo` takes the page locale; `sedia` stays `false` until the
  public check of P12; tests for the validation, both locales and the shipped config (shapes, not host names); guard test that no file
  under `apps/laman/src` mentions `demo/mula` (laman never starts a demo — design decision 3).
- **Files written by Kiro:** `apps/laman/konfig.json`, `apps/laman/src/lib/konfigLaman.ts`, `apps/laman/src/lib/konfigLaman.test.ts`,
  `apps/laman/src/lib/demoTiadaMula.test.ts` (new), `apps/laman/src/app/[locale]/_laman/CubaDemo.tsx`, `apps/laman/src/app/[locale]/page.tsx`,
  `.kiro/specs/demo/tasks.md` (task 16 ticked).
- **Edited by Claude Code (orchestrator):** `biome check --write` on `konfigLaman.test.ts` (formatting only); the stale type comment on
  `aplikasi.tempah.urlAsas` ("not the demo entries, which end in a locale" → "the demo cards carry their own `urlAsas`"), which Kiro
  reported but left because the prompt forbade other changes; the prompt, this log, `kredit.tsv`, D86. No product or test logic by hand.
- **Checks run by the orchestrator:**
  - tsc `apps/laman` rc 0; biome clean on `apps/laman`; pagar LULUS; vitest laman 115/115.
  - Sabotage: a laman file containing `"/api/demo/mula"` → guard red (names the file); `urlDemoLaman` without `?demo=1` → 3/115 red; restored → 115/115.
  - Live: laman `next dev` :3105 with `sedia` temporarily true (restored afterwards, not committed): `/ms` links
    `https://{tempah,hadir}-rangka.sasateguh.com/ms/masuk?demo=1`, `/en` the same with `/en/`; no `demo/mula` in either HTML.
- **Kiro's interpretations (kept):** the guard matches `demo/mula` (which also covers `/api/demo/mula`); an extra unit case for locale
  encoding in `urlDemoLaman`.

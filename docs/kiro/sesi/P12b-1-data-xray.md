# P12b-1 — X-ray provenance data: spec R10, region config, two scripts + tests (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T08:43:43Z → 08:52:46Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/fd3ae43f-7792-47a1-a724-c5e8e46e647c` (`scripts/kiro-sesi.sh "Task P12b-1"`).
- **Credits:** **14.93** (`/usage` kiroween-26: 1388.40 → 1403.33 of 4000).
- **Kiro features used:** spec workflow (requirement R10 → design "X-ray (R10)" with correctness properties X1–X3 → tasks 13 + 14 in
  `.kiro/specs/rangka-teras/`); custom agent `rangka` with its steering; hooks `postToolUse` (vitest `packages/aplikasi`: OK after
  `kawasan.json`) and `stop` (i18n OK, typecheck OK).
- **Prompt (summary):** add R10 X-ray mode to the rangka-teras spec; a hand-curated region list `packages/aplikasi/src/xray/kawasan.json`
  (key, files, log search tokens, spec requirement); `scripts/asal-usul.mjs` (session logs → first session that names each region +
  its own credits, `kredit.tsv` fallback, null when unknown, `--semak`); `scripts/peratus-rangka.mjs` (import walk from every non-test
  file of `apps/<app>/src` through relative, `@/` and `@rangka/*` exports → non-blank lines under `packages/` vs the app, `--semak`);
  fixture tests + a freshness test against the committed JSON. Full prompt: `state/kiro/P12b-1-prompt.txt`.
- **Files written by Kiro:** `.kiro/specs/rangka-teras/{requirements,design,tasks}.md`, `packages/aplikasi/src/xray/kawasan.json`,
  `scripts/asal-usul.mjs`, `scripts/peratus-rangka.mjs`, `scripts/xray-bersama.mjs` (sorted-key JSON writer + `--semak`),
  `scripts/xray-ujian.mjs` (temp-tree helper), `scripts/asal-usul.test.mjs`, `scripts/peratus-rangka.test.mjs`.
- **Kiro's judgement calls (from its answer):** region `kalendar` dropped (only the landing showcase renders `KalendarBulan`); the app
  wrappers `BarRangkaApp`/`TogolBahasaApp`/`MenuAkaunApp` added to their regions; whole-word, case-sensitive tokens; an id with two
  `kredit.tsv` rows gives null; CSS files are counted but their own imports are not followed.
- **Edited by Claude Code (orchestrator):** root `package.json` script `xray:jana` and two `biome.json` excludes for the generated JSON
  (Kiro asked for both; its write permission does not cover root files); `biome check --write` formatting on `scripts/`; ran
  `pnpm xray:jana` to generate `asal-usul.json` + `peratus.json`.
- **Checks run by the orchestrator:** `vitest run scripts/asal-usul.test.mjs scripts/peratus-rangka.test.mjs`: 45 passed, 3 failed
  (fixtures, see P12b-2).

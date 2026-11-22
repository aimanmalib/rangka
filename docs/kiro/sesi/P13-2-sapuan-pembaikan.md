# P13-2 — Fixes from the sweep: Tempah form focus, meta descriptions, placeholder text (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T16:11:33Z → 16:34:31Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/8f6da301-fc80-4f9c-a7ab-1382440934a5` (`scripts/kiro-sesi.sh "Task P13-2"`).
- **Credits:** **8.18** (`/usage` kiroween-26: 1493.67 → 1501.85 of 4000).
- **Kiro features used:** custom agent `rangka`; `postToolUse` hook ran the Tempah / aplikasi / laman vitest after each write; `stop` hook
  (i18n OK, typecheck OK); allow-listed shell `pnpm -s vitest run …`, `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`.
- **Why:** the production sweep (P13-1) failed (F) on the Tempah settings form on every face and language: after a rejected save the invalid
  input stayed 1 195–1 275 px above the viewport and focus stayed on Save. Lighthouse (mobile, production) failed `meta-description` on all six
  measured URLs. The Tempah message files still carried the generator's placeholder intro (not shown, but shipped in every page payload).
- **Prompt (summary):** (1) in `BorangPeraturan` and `BorangSumber`, after field errors focus the first invalid field in visual order with
  `fokusTampak` (the pattern of Hadir's `BorangTetapanHadir`); (2) `description` in `metadataAplikasi` from `aplikasi.keterangan`
  (Tempah, Hadir, Pinjam, generator templates) and in laman from `laman.keteranganMeta`; (3) real Tempah text for `aplikasi.tajuk` /
  `aplikasi.pengenalan`. Full prompt: `state/kiro/P13-2-prompt.txt` (git-ignored).
- **Files written by Kiro:** `apps/tempah/src/komponen/BorangPeraturan.tsx`, `BorangSumber.tsx`, `packages/aplikasi/src/kulit/LayoutLokaliti.tsx`,
  `packages/aplikasi/src/kulit/metadataAplikasi.test.ts` (new), `apps/laman/src/app/[locale]/layout.tsx`, mesej `ms.json` + `en.json` of laman,
  Tempah, Hadir and Pinjam, `packages/penjana/templat/mesej/{ms,en}.json.templat`.
- **Not done, and why:** the prompt asked for a component test per form. Kiro found that the repo has no DOM test environment (no jsdom /
  Testing Library; the lockfile lists them only as optional vitest peers) and did not add dependencies outside the named files. The regression
  check for the focus bug is therefore the committed WebKit check (F) of `e2e/sapuan.py`: red on production `f9977cf` (6 of 6 face/language
  runs), green on a dev server with this change (see P13-3 and `docs/QUALITY-SWEEP.md`).
- **Edited by Claude Code (orchestrator):** none.

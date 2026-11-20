# P9-47 — Hadir task 27, look: section hierarchy and one error style on the settings screen

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-20T04:22:08Z → 04:23:50Z, rc 0
- **Kiro session:** `~/.kiro/sessions/cli/13a66f6b-5d76-4b7e-9592-381a04322a17` (`scripts/kiro-sesi.sh "Task P9-47"`)
- **Credits:** **1.80** (`/usage` kiroween-26: 987.45 → 989.25 of 4000)
- **Kiro features used:** spec-driven polish for task 27 (stays ticked), custom agent `rangka` with the design brief `docs/REKA.md`.
- **Prompt (summary):** the orchestrator looked at the WebKit screenshots (iPhone 13, 320 px): (1) the five group legends had the same
  size and weight as the field labels under them, so the page read as one flat list; (2) a number-field error was plain red text while a
  type-row error had a stripe. Asked for section legends in the heading font with a rule and more space between sections than between
  fields (Hadir module only, shared legend untouched), and the stripe look on every field error of this screen.
- **Files written by Kiro:** `apps/hadir/src/komponen/{borangTetapanHadir.module.css,BorangTetapanHadir.tsx,TetapanJenis.tsx}`.
- **Kiro's choices (its report):** `.legendKumpulan` composes the shared legend + `--fon-tajuk`, `--saiz-md`, a 1 px `--garis` rule on
  the legend (a fieldset border would be cut by its legend), sections `--ruang-4` apart; the nested grace legend stays plain;
  `.angka p[id$="-ralat"]` gives `Medan`'s error paragraph the stripe (depends on `Medan`'s `-ralat` id suffix); layout unchanged
  (form ≤ 48rem, two number fields per row from 1024 px).
- **Edited by Claude Code (orchestrator):** nothing.

## Checks run by Claude Code (orchestrator), Node 22.23.5
- `pagar semak` LULUS; `biome check` clean.
- **Final** `e2e/hadir_tetapan.py` (WebKit, iPhone 13 ms, 320 en, 1440 ms; dev :3102 on a copy of `state/p6-demo.db`): **36/36, rc 0**
  (496 s); settings row restored, `e2e-` sesi deleted. Screenshots (a), (b), (e) per face in the evidence folder (`hadir-tetapan-*`).

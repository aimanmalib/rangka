# P7-14 — review fixes for Tempah task 18: section tabs, filled danger confirm, one slug rule

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T03:14:28Z → 2026-11-18T03:22:29Z
- **Kiro session:** `~/.kiro/sessions/cli/78bac287-8afd-4e1b-8066-d1111ba7832f` (`scripts/kiro-sesi.sh "Task P7-14"` before `/usage`)
- **Credits:** **1.74** (`/usage` kiroween-26: 298.50 → 300.24 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (11 `postToolUse` lines + `stop`), allow-listed shell.
- **What the hooks caught:** at 03:20 the vitest hook (whole Tempah project, 340 tests, 304 s on the loaded host) failed one test that
  this session did not touch: property P1 (`servis/tempahan.model.property.test.ts`, reference model) with counterexample zone
  `America/New_York`, day `2030-03-10` (the US spring-forward day), slot length 30, max 30 min, create at slot index 2 for 3 slots,
  then approve. Claude Code replayed it with `seed: -374600417, path: "13:1:2:2:2:2:2:2:2:2:2:3:4:8:8:7:7"`: it fails on every run, with
  the model and the service code as they were before P7-13 (P7-13 only added two re-export lines to `servis/tempahan.ts`). Recorded as
  the next fix (PELAN); not changed here.

```text
2026-11-18T03:20:32.270Z selepas-tulis apps/tempah/src/app/[locale]/o/[slug]/tindakan.ts [kait] vitest apps/tempah: problems
[kait]  FAIL  |@rangka/tempah| src/servis/tempahan.model.property.test.ts > P1 reference model > accepts an operation iff the model does, and never lets two blocking tempahan of a sumber overlap
[kait] Error: Property failed after 14 tests
2026-11-18T03:22:06.177Z selepas-tulis packages/ui/src/komponen/Butang.test.tsx [kait] vitest packages/ui: OK
2026-11-18T03:23:59.567Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

- **Files written by Kiro:** `apps/tempah/src/kerangka/tabOrg.module.css` (section tabs: 1 px `--garis` rule, text links,
  current = `--dakwat` 700 + 3 px `--papan` inset bar, scrolls inside itself, `--pensel` focus with negative offset),
  `apps/tempah/src/komponen/TindakanBaris.tsx` (confirm cancel / confirm reject use the new variant),
  `apps/tempah/src/app/[locale]/o/[slug]/tindakan.ts` (imports `slugSah`), `packages/ui/src/komponen/{Butang.tsx,butang.module.css,Butang.test.tsx}`
  (`jenis="bahayaPenuh"`: `--semak` fill, `--kertas` text).
- **Edited by Claude Code (orchestrator):** this log, `kredit.tsv`, D26, and the approval-flow e2e (`e2e/tempah_kelulusan.py`, the
  `--aliran` switch in `e2e/tempah-bar-geometri.py`; test code). The flow's wait after Approve now also waits for the row's busy
  button to go (the first run moved on while the row still showed "Memproses…").

## Checks run by Claude Code (orchestrator)
- `pagar semak` LULUS (P7-13's duplicate `tabOrg.module.css` gone); `typecheck`, `lint`, `semak-i18n` (0 problems) pass.
- WebKit against `next dev` Tempah (:3106) on the demo DB, through `~/ops/autopilot/bin/ujian-pelayar.sh`:
  - `python3 e2e/tempah-bar-geometri.py --db state/p6-demo.db --aliran kelulusan` → **rc 0, 16 checks, 0 failed** (126 s): staf books
    three slots, "Tempahan saya" lists them as "Menunggu kelulusan", cancel = two taps → "Dibatalkan"; staf on Approvals = "Untuk
    pentadbir sahaja", no rows; pentadbir (1440) approves one and rejects one with a reason; staf then sees "Diluluskan" and "Ditolak"
    with "Sebab ditolak: …". iPhone 13 (ms) 390/390, 320 (en) 320/320, 1440 1440/1440; no button under 44 px. 6 bookings `e2e-*` deleted.
  - `--aliran geometri` (bar invariants a–d with the new tab row above the grid) → **rc 0, 22 checks, 0 failed** (147 s); e.g. iPhone 13
    clash row 1: cell 306.6–436.5, panel top 444.4; 320 clash row 10: cell 285.5–398.6, panel top 406.4. 8 bookings `e2e-*` deleted.
  - No separate red run: on `62d5f64` the two pages do not exist (new feature, not a regression fix).

## Prompt

```text
Task P7-14 (Rangka): review fixes for task 18 (approval screens, done in P7-13) in `apps/tempah`. Measured in WebKit (iPhone 13, 320 px, 1440 px) by the orchestrator. Do NOT touch the day grid booking bar files (`komponen/PapanTempah.tsx`, `BarTempah.tsx`, `barTempah.module.css`, `tatal.ts`, `GridSlot.tsx`, `gridSlot.module.css`) and do not change behaviour of the actions or services.

1. The tab row `src/kerangka/TabOrg.tsx` + `tabOrg.module.css` looks exactly like the type filter chips (`komponen/tapisJenis.module.css`) — same bordered pill, same filled active state — so on the day grid page two rows of identical chips mean two different things, and the duplicate-code gate (pagar) rejects `tabOrg.module.css` as a copy of `tapisJenis.module.css`. Restyle the tabs as page-level section tabs in the REKA.md language (measured lines, paper): one row with a 1 px `--garis` bottom rule across the content width; each tab is a plain text link (no box, no fill), ≥ 44 px tall, `--dakwat-2`/muted text; the current tab is `--dakwat` text, weight 700, with a 3 px `--papan` bar on its bottom edge sitting on the rule (a border or an inset box-shadow, not a pseudo-element that can overflow). At narrow widths the row scrolls horizontally INSIDE itself (`overflow-x: auto`, no visible scrollbar needed, `scroll-snap` optional) and never widens the page; tabs do not wrap mid-label (`white-space: nowrap`). Focus ring: 2 px `--pensel` outline with negative offset so it is not clipped by the scroll container. Use only existing tokens (check the token file in `packages/ui` for the exact names; if a muted text token does not exist, use the one the grid labels use). The CSS must not repeat the chip block — no copied declaration blocks.
2. Confirming a destructive action ("Sahkan batal" / "Confirm cancel", "Sahkan tolak" / "Confirm reject" in `komponen/TindakanBaris.tsx`) currently uses the green primary button, the same look as "Luluskan". Add a filled danger variant to the shared `Butang` in `packages/ui/src/komponen/` (e.g. `jenis="bahayaPenuh"`: `--semak` fill, `--kertas` text, same disabled/busy rules as the others; tokens only) with a unit test next to the existing `Butang.test.tsx`, and use it for those two confirm buttons. The first-step buttons stay as they are ("Tolak"/"Batalkan tempahan" = outline danger, "Luluskan" = primary).
3. `src/app/[locale]/o/[slug]/tindakan.ts` has its own `SLUG_SAH` regex; import `slugSah` from `@/domain/keputusan` instead so the rule lives in one place (behaviour unchanged).

Rules: one allow-listed command per shell call, no `;`, `&&` or pipes; no `biome --write`. Run `pnpm -s vitest run --project @rangka/tempah src/domain src/servis/kelulusan.test.ts`, `pnpm -s vitest run --project @rangka/ui`, `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`; fix until all pass. List every file you changed.
```

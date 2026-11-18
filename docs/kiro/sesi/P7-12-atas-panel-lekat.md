# P7-12 — the panel's docked top, not its stale sticky rect (Tempah task 17 review)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T01:37:17Z → 2026-11-18T01:43:22Z
- **Kiro session:** `~/.kiro/sessions/cli/3634513d-f189-4927-9363-f1c1e6255006` (`scripts/kiro-sesi.sh "Task P7-12"` before `/usage`)
- **Credits:** **1.70** (`/usage` kiroween-26: 276.42 → 278.12 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (quoted below), allow-listed shell.
- **Files written by Kiro:** `apps/tempah/src/komponen/{tatal.ts,tatal.test.ts,PapanTempah.tsx}` (`atasPanelLekat` + 4 unit cases;
  `ukurDanTatal` uses it with the resolved sticky `bottom`).
- **Edited by Claude Code (orchestrator):** this log. No product code.

## Checks run by Claude Code (orchestrator)
- Probe (WebKit 320×640, `window.scrollTo` wrapped): right after the tap, at scrollY 0, the panel rect was 475–679 on a 640 px screen
  (height 204, sticky offset not re-applied yet); after the first scroll it sat at 436–640. The old code used 475 as the lower edge.
- `vitest run src/komponen src/domain` (Tempah): 141 tests pass; `pnpm -s typecheck`, `pnpm -s lint`, `semak-i18n` clean.
- Geometry check green, 22/22 (see the P7-10 log). Screenshots in the evidence folder (`P710-*`).

## Hook output (KAIT_LOG)
```text
2026-11-18T01:41:33.764Z selepas-tulis apps/tempah/src/komponen/tatal.test.ts [kait] vitest apps/tempah: OK
2026-11-18T01:41:34.852Z selepas-tulis apps/tempah/src/komponen/tatal.test.ts [kait] vitest apps/tempah: OK
2026-11-18T01:41:35.256Z selepas-tulis apps/tempah/src/komponen/tatal.ts [kait] vitest apps/tempah: OK
2026-11-18T01:41:36.058Z selepas-tulis apps/tempah/src/komponen/PapanTempah.tsx [kait] vitest apps/tempah: OK
2026-11-18T01:41:36.268Z selepas-tulis apps/tempah/src/komponen/PapanTempah.tsx [kait] vitest apps/tempah: OK
2026-11-18T01:44:02.286Z selepas-tulis apps/tempah/src/komponen/tatal.ts [kait] vitest apps/tempah: OK
2026-11-18T01:45:21.378Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

## Prompt

```text
Task P7-12 (Rangka): one more follow-up to P7-10/P7-11 in the Tempah booking grid. Only touch `apps/tempah/src/komponen/PapanTempah.tsx`, `apps/tempah/src/komponen/tatal.ts` and `apps/tempah/src/komponen/tatal.test.ts`. Do not start task 18.

Measured in WebKit at 320x640 with a probe wrapping `window.scrollTo`: right after a tap on a first-row cell (scrollY 0), the sticky panel (`rujukanBar`, `position: sticky; bottom: calc(var(--ofset-bawah) + env(safe-area-inset-bottom))`) reports `getBoundingClientRect()` top 475, bottom 679 with innerHeight 640: WebKit has not re-applied the sticky offset after the panel grew from empty to 204 px. After the first scroll it sits at 436-640. `ukurDanTatal` uses the stale top 475 as the lower edge of the space, scrolls 146.9 px instead of 186, and the cell below the tapped one stays under the panel (bottom 468 vs panel top 436).

Fix:
1. Add a pure helper in `tatal.ts`, e.g. `atasPanelLekat(panel: Tepi, tinggiSkrin: number, ofsetBawah: number): number` = `Math.min(panel.atas, tinggiSkrin - ofsetBawah - (panel.bawah - panel.atas))`: the top the panel has once it is docked to the bottom, or its real top when it sits higher (in flow at the end of the page). Unit tests: stale rect below the screen (475..679, 640, 0 -> 436), docked (436..640 -> 436), in flow higher up (300..504 -> 300), with a bottom offset (ofset 64).
2. In `ukurDanTatal`, the lower edge of the space is `Math.min(window.innerHeight, atasPanelLekat(rect of bar, window.innerHeight, ofsetBawah))`, where `ofsetBawah` is `parseFloat(getComputedStyle(bar).bottom)` (the resolved px of the sticky `bottom`; use 0 when it is not a number). Keep everything else from P7-10/P7-11.

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s typecheck` and `pnpm -s lint` and fix until they pass. List every file you changed.
```

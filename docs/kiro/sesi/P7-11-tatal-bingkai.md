# P7-11 — schedule the measurement for the next frame (Tempah task 17 review)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T01:19:08Z → 2026-11-18T01:22:23Z
- **Kiro session:** `~/.kiro/sessions/cli/3795af4d-949d-4a2a-b8d8-175ba0c68ab0` (`scripts/kiro-sesi.sh "Task P7-11"` before `/usage`)
- **Credits:** **0.53** (`/usage` kiroween-26: 275.89 → 276.42 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (quoted below; hook lines are stamped when the hook finishes), allow-listed shell.
- **Files written by Kiro:** `apps/tempah/src/komponen/PapanTempah.tsx` (ResizeObserver callback → `requestAnimationFrame`, pending frame
  cancelled on release).
- **Edited by Claude Code (orchestrator):** this log. No product code.
- **Result:** the hypothesis in the prompt (WebKit drops a smooth scroll started inside a ResizeObserver callback) was WRONG: the
  geometry check still failed the 320 px first-row tap. A later probe showed the real cause (stale sticky rect, fixed in P7-12).
  The one-measurement-per-frame scheduling is kept: it coalesces several resize notifications.

## Hook output (KAIT_LOG)
```text
2026-11-18T01:23:47.968Z selepas-tulis apps/tempah/src/komponen/PapanTempah.tsx [kait] vitest apps/tempah: OK
2026-11-18T01:25:45.253Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

## Prompt

```text
Task P7-11 (Rangka): one follow-up to P7-10 in `apps/tempah/src/komponen/PapanTempah.tsx`. Only touch that file. Do not start task 18.

Measured in WebKit at 320x640 (`e2e/tempah-bar-geometri.py` plus a probe that wraps `window.scrollTo`): after a plain tap on a cell in the first row, `ukurDanTatal()` runs from the ResizeObserver callback and calls `window.scrollTo({ top: 146.9, behavior: "smooth" })`, but `scrollY` stays 0 for the next 1.8 s and the cell below the tapped one stays under the panel. WebKit drops a smooth scroll that is started inside a ResizeObserver callback (the same call from the effect body worked in P7-8). The clash path passes now; keep it.

Fix: the ResizeObserver callback must not scroll directly. It schedules `ukurDanTatal` with `requestAnimationFrame`, cancelling a frame that is still pending (`cancelAnimationFrame`), so several resize notifications in one frame give one measurement. Cancel the pending frame in the effect cleanup and in the release on user interaction as well. Keep everything else from P7-10 (dependencies with `barisKonflik`, absolute `scrollTo`, the `Math.abs(jauh) < 1` skip, the release on `pointerdown`/`wheel`/`touchstart`/`keydown`, no timers).

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s typecheck` and `pnpm -s lint` and fix until they pass. List every file you changed.
```

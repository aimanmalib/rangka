# P7-10 — measure the scroll target after the layout settles (clash path), committed geometry check (Tempah task 17 review)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T01:02:36Z → 2026-11-18T01:08:25Z
- **Kiro session:** `~/.kiro/sessions/cli/889c854c-31b3-48a7-999b-e254c3985d8f` (`scripts/kiro-sesi.sh "Task P7-10"` before `/usage`)
- **Credits:** **1.65** (`/usage` kiroween-26: 274.24 → 275.89 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (5 `postToolUse` lines, all OK — quoted below), allow-listed shell.
- **Files written by Kiro:** `apps/tempah/src/komponen/{PapanTempah.tsx,tatal.ts,tatal.test.ts}` (`sasaranTatal`, effect depends on
  `barisKonflik`, `ResizeObserver` + absolute `scrollTo`, release on user input; test for a cell taller than the space).
- **Edited by Claude Code (orchestrator):** `e2e/tempah-bar-geometri.py` (the geometry check — test code, written by Claude Code, not
  product code), this log and the P7-11/P7-12 logs, `kredit.tsv`, `docs/02-DECISIONS.md` (D25), the date in the P7-9 log (17 Nov, erratum
  line), `scripts/gerbang-ujian.sh` (the Playwright Test step now runs when `playwright.config.ts` exists, not when `e2e/` exists — the
  geometry check needs a live dev server and is run by hand). Removed 15 leftover test bookings from earlier builder/reviewer runs (incl. "Ujian semak", Meeting Room 08:30) from the local
  demo DB `state/p6-demo.db` (not in git; backup taken first). Kiro's own `vitest` call was refused by the non-interactive permission
  prompt; Claude Code ran it: 12 tests pass.

## Hook output (KAIT_LOG)
```text
2026-11-18T01:07:01.662Z selepas-tulis apps/tempah/src/komponen/tatal.ts [kait] vitest apps/tempah: OK
2026-11-18T01:07:05.478Z selepas-tulis apps/tempah/src/komponen/tatal.test.ts [kait] vitest apps/tempah: OK
2026-11-18T01:07:05.892Z selepas-tulis apps/tempah/src/komponen/tatal.test.ts [kait] vitest apps/tempah: OK
2026-11-18T01:07:22.961Z selepas-tulis apps/tempah/src/komponen/PapanTempah.tsx [kait] vitest apps/tempah: OK
2026-11-18T01:07:23.789Z selepas-tulis apps/tempah/src/komponen/PapanTempah.tsx [kait] vitest apps/tempah: OK
2026-11-18T01:10:48.354Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

## Geometry check — red on `56d9a24`, green after P7-10…P7-12
`~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/tempah-bar-geometri.py --db state/p6-demo.db` against `next dev` (:3106, WebKit),
iPhone 13 and 320×640, ms and en, clash rows 1 (08:30) and 10 (13:00), 22 checks. Red = the three P7-10 files stashed (HEAD code).

Red, `rc=1`, 6 of 22 failed (excerpt; `panel.atas` is the top of the booking panel):
```text
GAGAL (c) iphone13-ms-r1 bertindih 3fbc66bc-e0f1-4891-b9f2-aea7ba5ebf22:1 {"vh": 664, "sw": 390, "cw": 390, "hdrBawah": 56, "panel": {"atas": 444.4, "bawah": 664}, "sel": {"atas": 392.6, "bawah": 522.5}, "seterusnya": null, "mesejDalamPanel": true, "teksMesej": "Slot ini sudah ditempah (08:30 hingga 09:00). Pilih masa lain.", "s
LULUS (c) iphone13-ms-r10 bertindih 3fbc66bc-e0f1-4891-b9f2-aea7ba5ebf22:10 {"vh": 664, "sw": 390, "cw": 390, "hdrBawah": 56, "panel": {"atas": 444.4, "bawah": 664}, "sel": {"atas": 309.1, "bawah": 439.0}, "seterusnya": null, "mesejDalamPanel": true, "teksMesej": "Slot ini sudah ditempah (13:00 hingga 13:30). Pilih masa lain.", 
GAGAL (b) 320-ms pilih baris 1 3fbc66bc-e0f1-4891-b9f2-aea7ba5ebf22:0 {"vh": 640, "sw": 320, "cw": 320, "hdrBawah": 56, "panel": {"atas": 436, "bawah": 640}, "sel": {"atas": 310.3, "bawah": 354.3}, "seterusnya": {"atas": 355.3, "bawah": 468.3}, "mesejDalamPanel": false, "teksMesej": null, "sahkanLumpuh": false}
GAGAL (c) 320-ms-r1 bertindih cc6fb563-4dee-47ab-ab9a-6d3b511bd13f:1 {"vh": 640, "sw": 320, "cw": 320, "hdrBawah": 56, "panel": {"atas": 386.4, "bawah": 640}, "sel": {"atas": 310.3, "bawah": 423.3}, "seterusnya": null, "mesejDalamPanel": true, "teksMesej": "Slot ini sudah ditempah (08:30 hingga 09:00). Pilih masa lain.", "sahkan
LULUS (c) 320-ms-r10 bertindih c7b094a2-ae48-46e0-8f91-1e39a895524a:10 {"vh": 640, "sw": 320, "cw": 320, "hdrBawah": 56, "panel": {"atas": 406.4, "bawah": 640}, "sel": {"atas": 290.5, "bawah": 403.6}, "seterusnya": null, "mesejDalamPanel": true, "teksMesej": "Slot ini sudah ditempah (13:00 hingga 13:30). Pilih masa lain.", "sahk
bersih: 8 tempahan e2e-9611ee07* dipadam
masa 255 s · 22 semakan · 6 gagal
GAGAL: (c) iphone13-ms-r1 bertindih 3fbc66bc-e0f1-4891-b9f2-aea7ba5ebf22:1
GAGAL: (b) 320-ms pilih baris 1 3fbc66bc-e0f1-4891-b9f2-aea7ba5ebf22:0
```

Green after P7-12, `rc=0` (excerpt):
```text
LULUS (c) iphone13-ms-r1 bertindih 3fbc66bc-e0f1-4891-b9f2-aea7ba5ebf22:1 {"vh": 664, "sw": 390, "cw": 390, "hdrBawah": 56, "panel": {"atas": 444.4, "bawah": 664}, "sel": {"atas": 306.6, "bawah": 436.5}, "seterusnya": null, "mesejDalamPanel": true, "teksMesej": "Slot ini sudah ditempah (08:30 hingga 09:00). Pilih masa lain.", "s
LULUS (c) iphone13-ms-r10 bertindih 3fbc66bc-e0f1-4891-b9f2-aea7ba5ebf22:10 {"vh": 664, "sw": 390, "cw": 390, "hdrBawah": 56, "panel": {"atas": 444.4, "bawah": 664}, "sel": {"atas": 307.1, "bawah": 437.0}, "seterusnya": null, "mesejDalamPanel": true, "teksMesej": "Slot ini sudah ditempah (13:00 hingga 13:30). Pilih masa lain.", 
LULUS (b) 320-ms pilih baris 1 3fbc66bc-e0f1-4891-b9f2-aea7ba5ebf22:0 {"vh": 640, "sw": 320, "cw": 320, "hdrBawah": 56, "panel": {"atas": 436, "bawah": 640}, "sel": {"atas": 270.3, "bawah": 314.3}, "seterusnya": {"atas": 315.3, "bawah": 428.3}, "mesejDalamPanel": false, "teksMesej": null, "sahkanLumpuh": false}
LULUS (c) 320-ms-r1 bertindih cc6fb563-4dee-47ab-ab9a-6d3b511bd13f:1 {"vh": 640, "sw": 320, "cw": 320, "hdrBawah": 56, "panel": {"atas": 386.4, "bawah": 640}, "sel": {"atas": 266.3, "bawah": 379.3}, "seterusnya": null, "mesejDalamPanel": true, "teksMesej": "Slot ini sudah ditempah (08:30 hingga 09:00). Pilih masa lain.", "sahkan
LULUS (c) 320-ms-r10 bertindih c7b094a2-ae48-46e0-8f91-1e39a895524a:10 {"vh": 640, "sw": 320, "cw": 320, "hdrBawah": 56, "panel": {"atas": 406.4, "bawah": 640}, "sel": {"atas": 285.5, "bawah": 398.6}, "seterusnya": null, "mesejDalamPanel": true, "teksMesej": "Slot ini sudah ditempah (13:00 hingga 13:30). Pilih masa lain.", "sahk
bersih: 8 tempahan e2e-9ea6a0d0* dipadam
masa 191 s · 22 semakan · 0 gagal
```
The 320 px first-row tap still failed after P7-10 (the clash cases passed); P7-11 and P7-12 found and fixed that cause.

## Prompt

```text
Task P7-10 (Rangka): fix the root cause of a scroll bug in the Tempah booking grid. Only touch `apps/tempah/src/komponen/PapanTempah.tsx`, `apps/tempah/src/komponen/tatal.ts` and `apps/tempah/src/komponen/tatal.test.ts`. Do not start task 18. Keep everything else in the file as it is (the bar flush with the bottom, the message inside the panel, the scroll on a plain tap are correct).

Measured in WebKit (iPhone 13 and 320x640) with `e2e/tempah-bar-geometri.py`: in the CLASH path (the user confirms a slot that someone else just booked) the clashing cell ends partly or mostly under the sticky panel. Cause: the effect in `PapanTempah.tsx` depends only on `[pilihan, bertembung]`. It measures when `setBertembung` commits, while the cell is still the 44 px "selected" cell; the router refresh that follows replaces it with a booked cell about 96-113 px tall, and the panel also grows (message line). Nothing measures again, so e.g. at 320 px the cell bottom is 410 px while the panel top is 406 px; on iPhone 13, row 08:30, only the top 21 px of the cell stayed visible.

Fix (measure after the layout settles, not once):
1. Move the target lookup into a pure helper in `tatal.ts`, e.g. `sasaranTatal(pilihan range + clash flags, ketukTerakhir)` returning `{ kunci, denganSeterusnya }` or null, or keep it in the component if a helper does not fit the types; the effect body must stay readable.
2. Effect dependencies: `[pilihan, bertembung, bertembung === null ? null : baris]` (compute that third value in a variable before the effect). So the grid refresh re-runs the effect ONLY while a clash is shown. A plain refresh with no selection, or with a selection and no clash, must NOT scroll (keep the existing early return when `pilihan === null && bertembung === null`).
3. Inside the effect, do the measure-and-scroll in a function `ukurDanTatal()`. Call it from a `ResizeObserver` that observes the target cell, the cell below it (when used) and the panel (`rujukanBar.current`); the observer's first callback after `observe` is the first measurement (after layout). Each call re-reads the panel top with `getBoundingClientRect().top` (after the message is inserted) and the cell rects.
4. Scroll to an ABSOLUTE position: `window.scrollTo({ top: window.scrollY + jauh, behavior })`, not `scrollBy`, so a second measurement during a smooth scroll does not add to the first. Skip when `Math.abs(jauh) < 1`.
5. Release: disconnect the observer in the effect cleanup, and also as soon as the user interacts (`pointerdown`, `wheel`, `touchstart`, `keydown` on window, passive listeners, removed in the cleanup) so the page never moves under the user's hand. No timers.
6. `tatal.test.ts`: add a test for a cell taller than the space above the panel (e.g. space 100..180 with gap 8, cell 120..232): the result places the cell top at the top of the space (it is not clipped silently at the bottom), and a test for the helper from step 1 if you add one.

Shell: one allow-listed command per call, no `;`, `&&` or pipes. Run `pnpm -s typecheck`, `pnpm -s lint` and `pnpm -s --filter @rangka/tempah exec vitest run src/komponen` and fix until they pass. List every file you changed.
```

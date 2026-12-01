# J10-1 — Hadir demo bug: the check-in address on the projector sent a phone to another demo copy

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-01T20:13:22Z → 21:08:22Z, **rc 124**: the orchestrator's 55-minute `timeout` stopped the run while Kiro was
  running its own last test command, so Kiro wrote no closing report. Every file below was written before that point.
- **Kiro session:** `~/.kiro/sessions/cli/c9da7d3a-b260-40f7-a745-b08773e55c28` (`scripts/kiro-sesi.sh "Task J10-1 — Hadir demo bug: the check-in address"`).
- **Credits:** **22.24** from `/usage` before and after the run: kiroween-26 1716.14 → **1738.38**/4000. The session file holds no
  per-request meter for this run (its metadata file is written when a run ends normally, and this one was stopped).
- **Kiro features used:** spec flow on the existing `demo` spec (R11 requirement in EARS form, design section, tasks 28 and on);
  custom agent `rangka`; `postToolUse` hook on each write; this time the agent's own `execute_bash` allow-list let it run `vitest`
  and `node scripts/semak-i18n.mjs` (typecheck and lint were refused: not in that list).
- **Why:** an independent review found that the QR and address on a Hadir demo projector send a phone with no cookies to sign-in
  with `ke` set; the only passwordless button, "Try as teacher", started a NEW demo copy and dropped `ke`, so the phone ended in
  another organisation and the projector count never moved.
- **Prompt (summary):** spec R11 first; `apps/hadir/src/demo/sertai.ts` (parse `ke` = exactly `/<ms|en>/o/<slug>/hadir/<id>`; find
  a LIVE Hadir demo copy that owns that sesi and is not the template; choose a `pengguna` demo user, an expected member not yet
  present first); route `POST /api/demo/sertai` (405, same-site check, demo on, the existing demo rate limit, then sign in and
  redirect to the rebuilt path; nothing written on a refusal); a shared "Join this session" block above the demo block on the
  sign-in page, text in BM + EN message files; tests. Full prompt: `state/kiro/J10-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `apps/hadir/src/demo/sertai.ts`, `apps/hadir/src/demo/sertaiHttp.ts`,
  `apps/hadir/src/app/api/demo/sertai/route.ts`, `apps/hadir/src/app/[locale]/masuk/page.tsx`, `apps/hadir/konfig.json` (the new
  route in the same list as `/api/demo/mula`), `apps/hadir/src/demo/ujian/sertaiUjian.ts`, `apps/hadir/src/demo/sertai.test.ts`,
  `apps/hadir/src/demo/sertaiHttp.test.ts`, `packages/aplikasi/src/masuk/BlokSertai.tsx`, `packages/aplikasi/src/masuk/BlokSertai.test.tsx`,
  `packages/aplikasi/src/masuk/BorangMasuk.tsx`, `packages/aplikasi/src/masuk/index.ts`, `packages/aplikasi/src/masuk/keadaanDemo.ts`,
  `packages/aplikasi/src/masuk/ButangDemo.test.tsx`, `packages/aplikasi/src/demo/mulaHttp.ts` (error code `sertaiTiada`),
  `packages/aplikasi/src/demo/pelayan.ts`, `packages/aplikasi/package.json` (export of the existing test helper `mulaUjian`),
  `packages/teras/mesej/{en,ms}.json` (`demo.sertai.*`, `ralat.demo.sertaiTiada`), `.kiro/specs/demo/{requirements,design,tasks}.md`.
- **Deviations:** the closing report is missing (rc 124, above). Kiro's own typecheck and lint calls were refused by the shell
  allow-list; the orchestrator ran them (below).

## Hook output (KAIT_LOG)

29 `selepas-tulis` lines. The spec, message and config files: `no check applies` / `i18n: OK`. Each write under `apps/hadir` or
`packages/aplikasi` started a full `vitest` run of that package while the change was still half written and the host load was
between 40 and 106; all 20 of those lines read `vitest <package>: problems` (test time-outs under that load, and worker time-outs such as
`Timeout terminating forks worker`). One failure was real: from the `BlokSertai.tsx` write on, `xray/penanda.test.ts` failed
(`data-rangka="demo-sertai"` is not an X-ray region; 14 lines). The orchestrator found it in the log after the run; J10-2 fixed it. The orchestrator stopped the hook runs still going at about 20:40 and 20:57
(its own processes, by PID). The tests were then run once on the finished change, below.

## Edited by Claude Code (orchestrator)

- `e2e/hadir_dua_peranti.py` (new): desktop 1440 projector of a NEW demo copy ("Try as admin", a sesi opened through the form)
  and a separate iPhone 13 WebKit context with no cookies that opens the check-in address; checks the join block is above the
  demo block with no sideways overflow, "Join this session" lands on the SAME `/<lang>/o/<slug>/hadir/<id>`, the projector code
  typed on the phone gives `berjaya`, and the projector count goes up by one without a reload. EN and BM; text from the message files.
- Biome formatting of the Kiro files (`biome check --write`: import order and line layout only, 4 files).
- This log, `docs/kiro/kredit.tsv` (one row), `docs/02-DECISIONS.md` (D115), and the generated count files (`pnpm xray:jana`,
  `node scripts/angka-laman.mjs`), compared with a fresh run by the Depot test gate. The submission texts keep the frozen set until J11.

## Checks (orchestrator)

- Control before the fix, against production (image `f159ba2`), `python3 e2e/hadir_dua_peranti.py --hadir
  https://hadir-rangka.sasateguh.com`, 2026-12-01 ≈20:22Z: **rc 1**; projector "0/9 present" / "0/9 hadir", the phone's sign-in
  page has no join button (`bil_butang: 0`) in EN and BM.
- `vitest run apps/hadir/src/demo packages/aplikasi/src/masuk packages/aplikasi/src/demo`: 24 files, **281 tests passed**. That run
  did not include `packages/aplikasi/src/xray`, where the hook had caught `penanda.test.ts` failing on the new marker (fixed in
  J10-2). After J10-2 and the regenerated files, the same paths plus `packages/aplikasi/src/xray` and
  `scripts/{angka,angka-laman,asal-usul,peratus-rangka}.test.mjs`: 39 files, **446 tests passed**.
- `node scripts/semak-i18n.mjs`: 6 pairs, 0 problems. `tsc --noEmit` in `apps/hadir` and `packages/aplikasi`: rc 0. `biome check`
  on the changed paths: clean after formatting.
- Sabotage controls (file restored after each): role filter removed and the fallback set to `pentadbir` in `pilihAhliSertai` →
  4 tests FAIL (39 passed); the end anchor removed from the `ke` pattern → 8 tests FAIL (extra segment, trailing slash, query,
  fragment, newline …).
- J9 recheck after the nightly reset (19:00Z), `python3 e2e/laluan_juri.py --hadir https://hadir-rangka.sasateguh.com --hanya-hadir`,
  2026-12-01 21:00Z, image `f159ba2`: **rc 0**, 8 checks; four NEW copies each `["Open", "Closed", "Closed", "Closed"]` /
  `["Dibuka", "Ditutup", "Ditutup", "Ditutup"]` and a 6-digit projector code.

## Deploy and live check (orchestrator, after commit `3adc612`)

- `deploy/deploy.sh --apl hadir`: `deployed rangka-hadir:3adc612 … OK` (healthy on try 2; the reset ran, "tenan dipadam: 11").
- `python3 e2e/hadir_dua_peranti.py --hadir https://hadir-rangka.sasateguh.com`, 2026-12-01 21:24Z, WebKit: **rc 0**, 10 checks.
  EN and BM, each with a NEW demo copy: the phone (iPhone 13, no cookies) sees "Join this session" / "Sertai sesi ini" above the
  demo buttons with no sideways overflow (390 = 390), lands on the SAME `/<lang>/o/<slug>/hadir/<id>`, the projector code gives
  `berjaya`, and the projector count goes **0/9 → 1/9** ("0/9 present" → "1/9 present"; "0/9 hadir" → "1/9 hadir") on the same
  page without a reload.
- Width 320 (WebKit), EN and BM, the check-in address of a new copy with no cookies: join block present, `scrollWidth` 320 = 320.
- `/api/demo/sertai`: GET → 405; a foreign Origin → 403; a join aimed at the template organisation → 303 to the sign-in page with
  no `Set-Cookie` (this host's address had used its demo starts for the window, so the rate limit answered first: `?demo=had`).
- J9 after this deploy: `e2e/laluan_juri.py --hanya-hadir` rc 0 (8 checks). J9a after this deploy: template administrator +
  repository password on the Tempah and Hadir hosts → **401** and **401**.
- `meta-awam https://hadir-rangka.sasateguh.com/en`: LULUS.

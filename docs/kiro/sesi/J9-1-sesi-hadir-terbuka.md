# J9-1 — Hadir demo bug: every new demo copy showed its seeded open session as "Closed"

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-01T19:36:22Z → 19:41:52Z, rc 0 (turn 277 s, 20 requests, 50 built-in tool uses).
- **Kiro session:** `~/.kiro/sessions/cli/dfb0d10a-78df-455b-bd74-12abb6ade151` (`scripts/kiro-sesi.sh "Task J9-1 — Hadir demo bug: a new demo copy"`).
- **Credits:** **10.51** metered in the session file (20 entries). `/usage`: kiroween-26 1705.63 → **1716.14**/4000.
- **Kiro features used:** spec flow on the existing `demo` spec (R10 requirement in EARS form, a design section, tasks 24–27);
  custom agent `rangka`; `postToolUse` hook on each write; `stop` hook (i18n + typecheck).
- **Why:** three new demo copies made with "Try as admin" on the Hadir host on 1 Dec showed four sessions, all "Closed", and no
  projector view. The production database showed why: the template organisation's open session had been closed by the lazy close
  (audit `sesi.tutup {"sebab":"tamat"}`, no actor) when its session list was loaded, ten days after the template instant. The clone
  copied the stored status, and the nightly reset left an existing session as it was.
- **Prompt (summary):** spec R10 first; in `klonHadir`, a template session closed by the lazy close at its planned end
  (`tamat = mula + panjang`) whose shifted planned end is still after the clone instant is copied open (`tamat` null); every other
  session is copied as before; `tutupLuput` closes nothing in an organisation that has a `demo_templat` row; new
  `pulihTemplatHadir` reopens such a template session at the nightly reset (judged against the template instant, `kehadiran` rows
  untouched); `semaiHadirDemo` and the reset script pass the template instant; tests (i) close the template's open session the way
  production did, clone, exactly one open session whose projector payload holds a code of digits, (ii) a property over clone
  instants up to 30 days later, (iii) the template sweep exemption, and the reset repair. Full prompt: `state/kiro/J9-1-prompt.txt`
  (git-ignored).
- **Files written by Kiro:** `apps/hadir/src/demo/klon.ts`, `apps/hadir/src/servis/sesiTutup.ts`, `apps/hadir/src/demo/semai.ts`,
  `scripts/demo-set-semula.ts` (one call), `apps/hadir/src/demo/klon.test.ts`, `apps/hadir/src/demo/klon.property.test.ts`,
  `apps/hadir/src/servis/sesiTutup.test.ts`, `apps/hadir/src/demo/semai.test.ts` (new), `.kiro/specs/demo/{requirements,design,tasks}.md`.
- **Deviations it named:** (1) its shell calls (reading the spec tails, running `vitest`) were refused: the shell is not in the
  trusted tool list of a non-interactive run, so it ticked the tasks "provisionally until the tests pass"; the orchestrator ran them
  (below). (2) It added three small `pulihTemplatHadir` tests that the prompt did not list (planned end not after the template
  instant, a session the file lists as closed, a missing organisation).

## Hook output (KAIT_LOG)

```
2026-12-01T19:37:54.467Z selepas-tulis .kiro/specs/demo/tasks.md [kait] no check applies
2026-12-01T19:37:54.554Z selepas-tulis .kiro/specs/demo/design.md [kait] no check applies
2026-12-01T19:37:54.559Z selepas-tulis .kiro/specs/demo/requirements.md [kait] no check applies
2026-12-01T19:39:03.565Z selepas-tulis scripts/demo-set-semula.ts [kait] no check applies
```

The post-write hooks on `apps/hadir` files each started a full `vitest apps/hadir` run at the same time (19 runs on a host with load
average near 50). A hook line is written only when its run ends; none had ended when the orchestrator stopped them at about 19:51
(its own processes, by PID), so they printed nothing. The tests were then run once, below. The `stop` hook (i18n + typecheck) was left
to finish.

## Edited by Claude Code (orchestrator)

- `e2e/laluan_juri.py`: new check (f) and flag `--hanya-hadir`: on Hadir `/<lang>/masuk?demo=1`, "Try as admin" makes a new demo
  copy; its sessions list must hold exactly one session with the "Open" badge (text read from `apps/hadir/mesej/<lang>.json`), and
  that session's `/paparan` must show a code of digits only, of the length given by `--kod-digit` (default 6, the Hadir settings
  default). It never signs in to the template organisation.
- Biome formatting of the Kiro files (`biome check --write`: import order and line layout only).
- This log, `docs/kiro/kredit.tsv` (one row), `docs/02-DECISIONS.md` (D114).
- Generated files, compared with a fresh run by the Depot test gate: `packages/aplikasi/src/xray/peratus.json` (`pnpm xray:jana`;
  Hadir app lines 8,698 → 8,775, Hadir share 49 % → 48 %) and `apps/laman/src/lib/angka.json` (`node scripts/angka-laman.mjs`;
  190 → 191 session logs, 1,754.81 → 1,765.32 credits). The submission texts keep the frozen set of `docs/kiro/angka-beku.md` until
  the second freeze (J11); the laman is redeployed in J11.

## Checks (orchestrator)

- Control before the fix, against production (image `9707cbb`), `python3 e2e/laluan_juri.py --hadir https://hadir-rangka.sasateguh.com
  --hanya-hadir`, WebKit iPhone 13 and 1440, EN and BM: **rc 1**, four new demo copies, badges `["Closed", "Closed", "Closed",
  "Closed"]` / `["Ditutup", …]`.
- `vitest run apps/hadir/src/demo apps/hadir/src/servis/sesiTutup.test.ts`: 9 files, **50 tests passed**.
- `vitest run scripts/demo-set-semula.test.mjs packages/teras/src/demo/setSemula.test.ts`: 2 files, 9 tests passed.
- `tsc --noEmit` in `apps/hadir`: rc 0. `biome check` on the changed files: clean after formatting.
- Sabotage controls (file restored after each): `apps/hadir/src/demo/klon.ts` from `HEAD` → "the copy of a template whose open sesi
  was closed by expiry has exactly one open sesi …" and the J9-a property FAIL (2 failed, 9 passed); `apps/hadir/src/servis/sesiTutup.ts`
  from `HEAD` → "J9: closes nothing for a demo template …" FAILS (1 failed, 12 passed).

## Deploy and live check (orchestrator, after commit `f159ba2`)

- `deploy/deploy.sh --apl hadir`: `deployed rangka-hadir:f159ba2 … OK` (healthy on try 1; the reset ran, "tenan dipadam: 5").
- Template state read from a read-only copy of the production database (no sign-in): "Perhimpunan Mingguan" is `dibuka` again,
  the three sessions the seed file lists as closed stay `ditutup`.
- `python3 e2e/laluan_juri.py --hadir https://hadir-rangka.sasateguh.com --hanya-hadir`, 2026-12-01 ≈20:12Z, WebKit iPhone 13 and
  1440, EN and BM, four NEW demo copies: **rc 0**, 8 checks passed. Each list: `["Open", "Closed", "Closed", "Closed"]` /
  `["Dibuka", "Ditutup", "Ditutup", "Ditutup"]`; each projector view shows a 6-digit code ("4/9 present").
- J9a still holds after this deploy: template administrator + repository password on the Hadir host → 401.
- `meta-awam https://hadir-rangka.sasateguh.com/en`: LULUS.

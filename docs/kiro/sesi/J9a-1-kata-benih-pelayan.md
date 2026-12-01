# J9a-1 — Security fix: production stops accepting the seed password from the repository; the nightly reset restores the Tempah template

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka`
  (model `auto`, agent engine V2), owner's Kiro account (`kiroween-26`), `KAIT_LOG` set, Node 22.
- **Run (UTC):** 2026-12-01T18:37:14Z → 18:43:18Z, rc 0 (the post-write hooks it started kept running after it returned; see below).
- **Kiro session:** `~/.kiro/sessions/cli/8bb75cc6-2f7e-4e1c-a268-996155f99b35` (`scripts/kiro-sesi.sh "Task J9a-1 — security fix: production must stop"`).
- **Credits:** **10.58** metered in the session file (22 entries). `/usage`: kiroween-26 1695.05 → **1705.63**/4000.
- **Kiro features used:** spec flow on the existing `demo` spec (R9 requirements in EARS form, a design section, tasks 20–23);
  custom agent `rangka`; `postToolUse` hook on each write (`vitest packages/teras` / `vitest apps/tempah`); `stop` hook (i18n + typecheck).
- **Why:** an independent review measured that `POST /api/auth/sign-in/email` on the Tempah and Hadir hosts accepted the template
  administrator with the `kataLaluanDemo` value of `packages/teras/benih.json` (HTTP 200). Once the repository is public, anyone could
  edit the demo template organisation, and every visitor copy would inherit it. The nightly reset did not restore the Tempah template
  either: `semaiTempah` only adds what is missing.
- **Prompt (summary):** spec R9 first; `kataLaluanBenih(data, env)` returns `RANGKA_KATA_BENIH` when set (at least 24 characters, the
  error never holds the value) and the file value otherwise; `semai(db, auth, data, { kataLaluan })` makes the credential password of
  every existing seeded user match (better-auth's own hasher; a match writes nothing; a change deletes that user's sessions) and sets
  a renamed seeded organisation back to its file name; `semaiTeras.ts` and `jalan.ts` pass the env-aware password; new
  `pulihTemplatTempah` restores the Tempah template (bookings re-seeded, rooms not in the file deleted, the others set back to the
  file values) at the frozen template instant; `deploy/deploy.sh` creates the secret; tests for each. Full prompt:
  `state/kiro/J9a-1-prompt.txt` (git-ignored).
- **Files written by Kiro:** `packages/teras/src/benih/benih.ts`, `packages/teras/src/benih/jalan.ts`,
  `packages/teras/src/demo/semaiTeras.ts`, `apps/tempah/src/demo/semai.ts`, `packages/teras/src/benih/benih.test.ts`,
  `apps/tempah/src/demo/semai.test.ts`, `.kiro/specs/demo/{requirements,design,tasks}.md`.
- **Deviations it named:** (1) its write to `deploy/deploy.sh` was refused (the agent has no write access there); it printed the
  block to insert, and left task 23 unticked. (2) It could not run the tests itself, so it left tasks 21 and 22 unticked. (3) It also
  creates a credential row when an existing seeded user has none (not in the prompt). (4) It flagged as unverified that
  `auth.$context.password.{hash,verify}` exist in better-auth 1.7.14; the tests below exercise both.

## Hooks — what they printed (quoted from `KAIT_LOG`)

```
2026-12-01T18:38:07.467Z selepas-tulis .kiro/specs/demo/requirements.md [kait] no check applies
2026-12-01T18:42:29.352Z selepas-tulis .kiro/specs/demo/tasks.md [kait] no check applies
2026-12-01T19:00:02.253Z selepas-tulis packages/teras/src/benih/benih.ts [kait] vitest packages/teras: problems
[kait]  FAIL  |@rangka/teras| src/benih/benih.test.ts > semai > tetapan on re-run > leaves tetapan rows (including the timestamp) identical when nothing changed
[kait] Error: Test timed out in 60000ms.
[kait]  FAIL  |@rangka/teras| src/demo/anjak.property.test.ts > D3: whole-day shift in a zone (Tempah) > a time that does not exist on the target day lands after the gap, on the same date, and never throws
[kait] Error: Test timed out in 30000ms.
...
2026-12-01T19:06:50.360Z selepas-tulis packages/teras/src/benih/benih.test.ts [kait] vitest packages/teras: problems
```

Every post-write hook on `packages/teras` reported "problems", and every quoted failure is a timeout: one hook per write started a
full `vitest packages/teras` run at the same time (about twenty runs) on a host with load average 45. The hook line is written when
its run ends, so the times are 17–24 minutes after the writes. The orchestrator stopped the eleven hook runs still going at 19:09
(its own processes, by PID). The `stop` hook (i18n + typecheck) was left to finish.

## Edited by Claude Code (orchestrator)

- `deploy/deploy.sh`: the block Kiro printed, inserted as given (comment reworded): when `DEMO=1` and the secrets file has no
  `RANGKA_KATA_BENIH=` line, append one from `openssl rand -hex 24` (umask 077, mode 0600, never printed).
  `bash deploy/uji-skrip.sh`: ok 12/12; `bash -n` clean.
- `e2e/hos_lokal.py` (new) and one call each in `e2e/hadir_layout.py` (`log_masuk`, which the gallery and video capture scripts
  import), `e2e/tempah-bar-geometri.py` (`masuk`), `e2e/tempah_qr.py`, `e2e/demo_tolak.py`: a script stops before it types the
  repository seed password into any host other than `localhost` / `127.0.0.1` / `::1`. `python3 e2e/hos_lokal.py --uji`: OK.
- `CONTRIBUTING.md`: the seed password line now says development only; production uses a server-side secret.
- Biome formatting of the Kiro files (`biome format --write`, layout only).
- `.kiro/specs/demo/tasks.md`: tasks 21–23 ticked after the checks below passed.
- This log, `docs/kiro/kredit.tsv` (one row), `docs/02-DECISIONS.md` (D113).
- `packages/aplikasi/src/xray/peratus.json` regenerated with `pnpm xray:jana` (generated file; the Depot test gate
  `scripts/peratus-rangka.test.mjs` compares it with a fresh run): Tempah app lines 6,321 → 6,366, Tempah share 57 % → 56 %. The
  submission texts keep the frozen set of `docs/kiro/angka-beku.md` until the second freeze (J11).
- `apps/laman/src/lib/angka.json` regenerated with `node scripts/angka-laman.mjs` (generated file; `scripts/angka-laman.test.mjs`
  compares it with the repository): 189 → 190 session logs, 1,744.23 → 1,754.81 credits. The laman is redeployed in J11.

## Checks (orchestrator)

- `vitest run packages/teras/src/benih/benih.test.ts apps/tempah/src/demo/semai.test.ts`: 2 files, 20 tests passed (298 s on the
  loaded host).
- Sabotage controls (file restored after each): (b) `apps/tempah/src/demo/semai.ts` from `HEAD` → "semaiTempahDemo restores the
  template > brings an edited template back to what a fresh seed gives" FAILS (1 failed, 6 passed); (a) the password sync in
  `pastikanPengguna` replaced by `ditukar: false` → "replaces the password of existing users, ends their logins and counts them"
  FAILS (1 failed, 3 passed).
- `vitest run scripts/demo-set-semula.test.mjs packages/teras/src/demo/setSemula.test.ts`: 2 files, 9 tests passed.
- `tsc --noEmit` in `packages/teras` and `apps/tempah`: rc 0. `biome check` on the changed folders and `e2e`: clean after formatting.

## Deploy and live check (orchestrator, after commit `9707cbb`)

- `deploy/deploy.sh --apl tempah` then `--apl hadir`: both `deployed … 9707cbb … OK` (healthy on try 2, reset ran: "tenan dipadam: 0").
  The secrets file of each app now holds one `RANGKA_KATA_BENIH` line (counted, not printed).
- `POST https://<host>/api/auth/sign-in/email` with the template administrator and the repository password, 2026-12-01T19:21Z:
  `tempah-rangka.sasateguh.com` → **401**, `hadir-rangka.sasateguh.com` → **401**; the jury seed account → 401 on both.
- "Try as admin" on `/en/masuk?demo=1`, WebKit iPhone 13, one press per app: Tempah reaches a new demo copy's day grid in 1.59 s
  (bookings shown, 5 waiting for approval); Hadir reaches the sessions list in 1.28 s.
- `meta-awam`: LULUS on `https://tempah-rangka.sasateguh.com/en` and `https://hadir-rangka.sasateguh.com/en`.

# P11b-26 — Demo spec task 18: WebKit e2e of the refusals (sign-up, method, Origin, double press, rate limit, 320 px) (written by Kiro)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-21T06:07:35Z → 06:10:32Z, rc 0 (background run).
- **Kiro session:** `~/.kiro/sessions/cli/fe9e733f-6270-4c47-a6dd-af8e60e2f4bb` (`scripts/kiro-sesi.sh "Task P11b-26"`).
- **Credits:** **6.42** (`/usage` kiroween-26: 1367.95 before → 1374.37 after, of 4000).
- **Kiro features used:** spec-driven tasks (task 18 of `.kiro/specs/demo/tasks.md`, properties D7 and D8), custom agent `rangka` with
  its steering, agent hooks `postToolUse` + `stop`. The orchestrator ran every check below (the agent's shell is refused in non-interactive mode).
- **Prompt (summary):** task 18 only, no product code; one script `e2e/demo_tolak.py` built on `e2e/demo_asas.py` (import, never copy);
  `--url-hadir`; N and M from `demo.lalai.json` overridden by the app `konfig.json` `tetapan.tetapanDemo`; messages from the teras files;
  checks (a) sign-up 403 + no `pengguna` row + seeded sign-in 200, (b) GET 405, (c) foreign and missing Origin 403, (d) double click =
  one POST, (e) N presses from one fixed address then the (N+1)th from a new context with the same address → translated limit message,
  no tenant, another address unaffected, (f) 320 px both sign-in pages, both languages.
- **Files written by Kiro:** `e2e/demo_tolak.py` (new, 253 lines), `e2e/demo_asas.py` (+ `tetapan_demo_app`, `asal_url`, `mesej_teras`,
  `cari_butang`, fixed `ip` in `konteks_demo`, `tambah` hook in `baca_hujah`/`jalan_demo`; `tekan_demo` uses `cari_butang`),
  `.kiro/specs/demo/tasks.md` (task 18 ticked).
- **Edited by Claude Code (orchestrator):** none in the scripts or product code. The prompt, this log, `kredit.tsv`, D88.
- **Checks run by the orchestrator** (Tempah `next dev` :3106 + Hadir :3102 on a throwaway copy of the demo DB after
  `pnpm demo:set-semula`, `RANGKA_DEMO_RAHSIA` = 48 random hex chars, `BETTER_AUTH_URL` = each server's URL; servers stopped by PID afterwards):
  - `py_compile` ok; pagar LULUS; `legasi semak --lintas` LULUS on both files.
  - `ujian-pelayar.sh python3 e2e/demo_tolak.py --db <copy>`: **15/15, rc 0, 141 s.** (a) Tempah + Hadir sign-up 403
    `ralat.demo.daftarTutup`, 0 rows; seeded sign-in 200. (b) 405 both apps, 0 → 0 tenants. (c) 403/403 both apps, no tenant.
    (d) iPhone 13 ms double click: 1 POST, 1 new tenant. (e) N = 10, M = 60: 10 presses reached the org home, 1 slug, 1 tenant;
    the 11th → `/en/masuk?demo=had&minit=48`, text "Too many starts from your connection. Try again in 48 minutes.", no tenant;
    another address started a tenant. (f) 320/320 on `/ms` and `/en` sign-in of both apps, both buttons visible. Cleanup "tenan dipadam: 3".
  - **Sabotage (control):** `had.ts` check changed to `bil <= permulaan + 1000` → **rc 1, 1/15 red** ((e) never reached the refusal; landed
    on the org home). File restored (`git diff` empty).
  - Regression of the shared helper: `tempah_demo.py` 6/6 (36 s) and `hadir_demo.py` 10/10 (44 s) on the same servers.
  - Screenshots: `demo-tolak-e-had.png` (320 en refusal), `demo-tolak-f-{tempah,hadir}.png` in the evidence folder.

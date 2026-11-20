# P9-49 — Hadir task 29: end-to-end flow with the kod read from the projector screen

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-20T06:41:15Z → 06:45:34Z, rc 0
- **Kiro session:** `~/.kiro/sessions/cli/fc4af5d4-a2dd-438f-8e4f-1699bde802ae` (`scripts/kiro-sesi.sh "Task P9-49"`)
- **Credits:** **6.50** (`/usage` kiroween-26: 1008.18 → 1014.68 of 4000)
- **Kiro features used:** spec-driven work against `.kiro/specs/hadir/tasks.md` task 29 (Kiro ticked it) and requirements R6–R9, R14;
  custom agent `rangka` with its steering files; agent hook `postToolUse` on each write (`[kait] no check applies` for the Python
  files) and the `stop` hook (`i18n: OK`, `typecheck: OK`).
- **Prompt (summary; full text in the session transcript):** write ONE script `e2e/hadir_aliran.py` on the shared runner
  `jalan_suite`: three browser contexts (staf, pengguna, second pengguna), the pengguna types the kod READ FROM THE STAF'S PROJECTOR
  (`[data-kod]`), not from the database; checks (a) projector kod + "0 of y", (b) check-in URL from the sesi list = projector address,
  no query/kod, (c) wrong kod refused, (d) right kod → success, status, local time, one row (one re-read allowed if two windows pass),
  (e) projector count → "1 of y" by its own polling within 2 × `saatDenyut` + 5 s, (f) "already marked" on reload and from the list
  with the same time, (g) staf sesi page shows the name and status, (h) two-step close, the second pengguna's open form answers
  "closed", reload = not-available panel, (i) no kod in audit, no overflow, result regions between the bars. Faces iPhone 13 (ms) and
  320×640 (en); reuse helpers by import (no copied blocks).
- **Files written by Kiro:** `e2e/hadir_aliran.py` (new, 322 lines), `e2e/hadir_asas.py` (`ADA_KOD_JS` and `tutup_paparan` moved in),
  `e2e/hadir_daftar.py` (uses `tutup_paparan`), `e2e/hadir_paparan.py` (imports `ADA_KOD_JS`), `.kiro/specs/hadir/tasks.md` (task 29 ticked).
- **Kiro's choices (its report):** one `Aliran` class per face with one method per step; (d) reloads the check-in page before each
  attempt so the earlier "wrong kod" result cannot be mistaken for the new answer; (e) starts its clock at the success text; (g) opens
  the sesi page in a second tab of the staf context so the projector keeps polling for (h); the address in `[data-alamat]` has no
  locale segment, so (b) compares paths with `/ms` or `/en` removed; `hadir_paparan.py` keeps its inline close (it reads the database
  between the two presses).
- **Edited by Claude Code (orchestrator):** none in product or test code. Wrote the prompt, ran the checks below, this log, the
  credit row and D68 in `docs/02-DECISIONS.md`. Kiro's shell was refused in non-interactive mode, so it ran nothing itself.

## Checks run by Claude Code (orchestrator)
- `python3 -m py_compile` and an import of `hadir_aliran`, `hadir_daftar`, `hadir_paparan`: ok. `legasi semak --lintas --kandidat` on
  `e2e/hadir_aliran.py`, `e2e/hadir_asas.py`, `.kiro/specs/hadir/tasks.md`: LULUS.
- **e2e `e2e/hadir_aliran.py`** (WebKit through `ujian-pelayar.sh`; dev :3102 on `state/p6-demo.db`): **30/30, rc 0** (380 s). Measured:
  projector kod 6 digits, count 0/9 → 1/9 in 2.6 s (iPhone 13) and 1.5 s (320) against a limit of 11 s (`saatDenyut` 3); the right kod
  was accepted on the first read both times; "already marked" showed the same time text as the success ("20 Nov 2026, 2:50:39 PTG" /
  "Nov 20, 2026, 2:52:35 PM"); closed refusal "Sesi ini sudah ditutup." / "This session is already closed."; result regions between the
  top bar (56) and the bottom bar (600 / 576); `scrollWidth == clientWidth` on all five pages per face; 3 audit rows, none holding any of
  the 5 / 4 kods shown or typed; both `e2e-` sesi deleted.
- **Sabotage control** (projector temporarily shows the kod reversed, `PapanKod.tsx` `{papan.kod.split("").reverse().join("")}`;
  file restored afterwards, `git status apps/` clean): **rc 1, 12/30 failed** — (d) `kodSalah` after two projector reads on both
  faces, so (e) count stayed 0/9 after 17.6 s / 16.9 s, (f) the form was still there, (g) "Tidak hadir" / "Not present". The test
  therefore depends on the kod as shown on screen, not on the database.
- Regression after the helper moves: `e2e/hadir_daftar.py` **42/42, rc 0** (494 s; it now closes through `tutup_paparan`), run on its
  own (two Hadir suites at once delete each other's `e2e-` sesi). `hadir_paparan.py` only changed an import (`ADA_KOD_JS`, same
  string) — import check ok.

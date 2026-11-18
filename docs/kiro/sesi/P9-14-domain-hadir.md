# P9-14 — Hadir task 9: pure domain modules

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T20:57:49Z → 2026-11-18T21:12:59Z (rc 0, background run)
- **Kiro session:** `~/.kiro/sessions/cli/5292932c-1fc6-4b67-9f5d-616112563bc8` (`scripts/kiro-sesi.sh "Task P9-14"` before `/usage`)
- **Credits:** **10.19** (`/usage` kiroween-26: 520.68 → 530.87 of 4000)
- **Kiro features used:** custom agent `rangka`; spec-driven task (`.kiro/specs/hadir/tasks.md` task 9, design sections "Time",
  "The rotating code", "Check-in algorithm", "Module boundaries", properties P1–P4, P10, P18 as context); agent hook `postToolUse`
  on every write (vitest of the touched package); allow-listed shell (`pnpm -s vitest run …`, `pnpm -s typecheck`, `pnpm -s lint`).
  `biome check --write` was refused by the non-interactive permission gate, so Kiro applied the formatting by file edits.
- **Prompt (summary; full text in the session transcript):** "Task P9-14": write the nine pure modules of `apps/hadir/src/domain/`
  named in the design (`tetingkap`, `kod`, `keadaan`, `cubaan`, `status`, `jangkaan`, `kiraan`, `urlDaftar`, `paparan`) with no DB,
  no clock reads and no random source of their own (`sekarang` and `acak` are parameters; `timingSafeEqual` allowed); agree with the
  task-8 test model's interpretations without importing it; unit tests for the edges the properties do not name; no property tests
  (task 15); do not copy Tempah's origin check — move it to one `@rangka/teras` export used by both apps.
- **Files written by Kiro:** `apps/hadir/src/domain/{tetingkap,kod,keadaan,cubaan,status,jangkaan,kiraan,urlDaftar,paparan}.ts`
  each with a `*.test.ts`; new `packages/teras/src/url.ts` (`asalHttp`) + `url.test.ts`, exported from `packages/teras/src/index.ts`;
  `apps/tempah/src/domain/qr.ts` (`urlQrSumber`) now calls `asalHttp` (its tests unchanged); task 9 ticked in `tasks.md`.
- **Kiro's interpretations (its report, for tasks 10–12):**
  - `bakiMs` is `null` before `mula` (like `indeksTetingkap`); on an exact window edge it returns a full window.
  - `keadaanBerkesan`: a stored `ditutup` always reads `manual` (the input has no close reason; a swept lazy close reads the same —
    the audit `sebab` tells them apart) and wins over `belumMula`.
  - `janaKod` caps at 10 000 draws (a broken `acak` throws instead of looping); `elak` entries that are not codes of that length are
    ignored for the "every value excluded" check; exported type `Acak`.
  - `padanKod` compares UTF-8 bytes; a different length returns `false` (length is public — it is a setting).
  - `langkahCubaan.mulaKunci` is true when the new count reaches the limit; it fires once because the service passes the effective
    `bil` from `keputusanCubaan` (reset to 0 after a lockout ends).
  - `pilihJangkaan` sorts ids by code unit; unknown ids → `{ ok: false, tidakDikenali }` (unique, sorted); an empty result is a success.
  - `kiraKehadiran` de-duplicates expected ids; a person twice in `kehadiran` counts once (first row); `peratus` is not rounded.
  - `StatusKehadiran` type lives in `status.ts`, so `domain/` imports no DB code.
  - `urlDaftarMasuk` throws on an empty slug/id and on `.`/`..` (a browser would resolve them to another path); `asalHttp` drops
    credentials, path, query and fragment.
  - `paparan.ts`: open payload `{ keadaan: "dibuka", tetingkap, bakiMs, saatDenyut, adaKod: true }`; closed/not started
    `{ keadaan: "ditutup", sebab }` with no kod field; client rule `paparanKod(bakiDiterima, berlaluMs, pollGagal)` — a failed poll
    first, ≤ 0 ms or `NaN` → `habis`, else remaining ms + seconds rounded up.
- **Kiro's own checks:** typecheck pass; Hadir 198/199 when three vitest projects ran at once (`ujian/penjana.test.ts` 5 s timeout
  under load, 19/19 alone); teras 153; Tempah domain 303. It could not run `pagar` (not a package script).
- **Edited by Claude Code (orchestrator):** no code. Wrote the prompt, this log, the `kredit.tsv` line and D45.

## Checks run by Claude Code (orchestrator), Node 22
- `pnpm -s typecheck` rc 0; `biome check apps/hadir/src packages/teras/src apps/tempah/src/domain`: 136 files, clean, no fixes.
- vitest Hadir + teras: 35 files, 352/352 (new domain files 9 files 78/78; `url.test.ts` 8/8); Tempah `domain/qr*` 16/16.
- `pagar semak` LULUS (the origin check exists once, in teras).
- `legasi semak --lintas`: LULUS on `packages/teras/src/url.ts` (alone) and on one call with `--kandidat apps/hadir/src/domain` (18 files), `packages/teras/src/url.test.ts` and `apps/tempah/src/domain/qr.ts` (0 paragraphs blocked, 0 secret-term matches).

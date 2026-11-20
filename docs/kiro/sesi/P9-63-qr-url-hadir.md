# P9-63 — Hadir task 35: QR URL and sign checks (R9, R6, property P18)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-20T15:48:28Z → 15:51:41Z, rc 0.
- **Kiro session:** `~/.kiro/sessions/cli/490da4f9-737f-4014-896a-e9047315607b` (`scripts/kiro-sesi.sh "Task P9-63"`)
- **Credits:** **4.47** (`/usage` kiroween-26: 1152.74 before → 1157.21 after, of 4000).
- **Kiro features used:** spec-driven task (task 35 ticked by Kiro), custom agent `rangka` with its steering, agent hooks
  `postToolUse` + `stop`. The one shell call of the agent (`wc -l`) was refused ("approval not supported in non-interactive mode"),
  so Kiro wrote code without running it; the orchestrator ran every check below and stopped the hook's parallel vitest runs by PID.
- **Prompt (summary):** task 35 — (1) one shared test helper for drawing and decoding a QR (`lukisRgba` + jsQR was copied in the teras
  and Tempah tests); (2) property P18 for `urlDaftarMasuk`: exact `<origin>/o/<slug>/hadir/<id>` for generated bases, slugs of the real
  slug rule and ids of the shape the service creates; no kod of the real generator in the URL; the QR matrix at the projector's ECC and
  quiet zone (from config) decodes to the same URL; (3) e2e check (k) in `e2e/hadir_paparan.py`: no stored kod in any request URL of
  the staf projector page, `page.url`, any `href`/`src`/`action`/`formaction`/`data-*` value, or the decoded QR text; (4) tick task 35.
- **Files written by Kiro:** `packages/teras/src/ujian/qr.ts` (new, test-only: `lukisRgba`, `nyahkodQr`), `packages/teras/package.json`
  (export `./ujian/qr`), `packages/teras/src/qr.test.ts` and `apps/tempah/src/domain/qr.test.ts` (local copies removed, assertions
  unchanged), `apps/hadir/src/domain/urlDaftar.property.test.ts` (new, P18 (a)–(c) + a check that the slug generator only yields
  `slugSah` slugs), `e2e/hadir_asas.py` (`ATRIBUT_URL_JS`, `PerekamUrl`), `e2e/hadir_paparan.py` (check (k)), `.kiro/specs/hadir/tasks.md`.
- **Edited by Claude Code (orchestrator):** the prompt, this log, `kredit.tsv`, D75, the sabotage script `state/kiro/sabotaj-P963.sh`
  (not committed). No product or test file was edited by hand; no product code changed in this task.
- **Shapes Kiro found:** slug = `slugSah` in `packages/teras/src/peranan.ts` (3–40 of `a-z 0-9 -`, no hyphen at either end); sesi id =
  `crypto.randomUUID()` in `bukaSesi` (`apps/hadir/src/servis/sesi.ts`).
- **Kiro's interpretations (kept):** the expected origin is built from the generated parts, not with `new URL` (the test does not reuse
  the code under test); ports 1024–65535 only (never a scheme default); "kod as its own run" = a maximal run of digits equal to the kod
  (a substring match would hit the UUID's digit groups), and draws where the kod already equals a digit run of the origin, slug or id
  are skipped with `fc.pre` (comment in the test); (c) 15 runs, describe timeout 120 s; the e2e recorder is attached right after sign-in,
  so the form POST and the redirect are covered, and the stored codes are read at the end so every window is checked. Tempah's
  `package.json` still lists `jsqr` (now used only through `@rangka/teras/ujian/qr`) — left for the P13 sweep.

## Checks run by Claude Code (orchestrator), Node 22
- `tsc --noEmit` apps/hadir, packages/teras, apps/tempah: rc 0 each; biome on the five TS/JSON files: clean; `py_compile` e2e: ok.
- vitest `urlDaftar*` (Hadir), `qr.test.ts` (teras, Tempah): **32/32**.
- Sabotage controls (`state/kiro/sabotaj-P963.sh`, file restored from a copy each time): S1 `?s=1` appended to the check-in URL →
  P18 1/4 red; S2 the base path kept → 1/4 red; S3 the base query appended → 1/4 red.
- e2e `hadir_paparan.py` (Hadir dev :3102, `state/p6-demo.db`, WebKit iPhone 13 ms / 320 en / 1440 ms): **45/45**, rc 0 (was 42 checks;
  (k) per face: 119–129 URLs, 57–67 requests, 2–3 stored codes, 14–24 polls seen, 0 leaks). The 3 `e2e-` sesi deleted at the end.
- e2e control S4 (the projector poll sent the shown kod as `?k=`, file restored after): rc 1, **(k) GAGAL on all three faces**
  (15–21 leaks each); (e) also GAGAL there (its route pattern `**/paparan/denyut` no longer matches a URL with a query) — 39/45.
- `bash scripts/gerbang-ujian.sh` (with the ignored local Lighthouse reports `state/lh/out` moved aside — biome read them): rc 0,
  lint + typecheck + vitest **1963/1963** (199 files) + BM/EN keys.
- `legasi semak --lintas --kandidat`: `urlDaftar.property.test.ts`, `hadir_paparan.py`, `hadir_asas.py`, `tasks.md` — all LULUS. pagar LULUS.

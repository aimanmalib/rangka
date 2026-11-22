# P9-48 — Hadir task 28: phone layout, full-width projector shell, sticky check-in action, localised 404

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Run (UTC):** 2026-11-20T05:09:03Z → 05:19:46Z, rc 0
- **Kiro session:** `~/.kiro/sessions/cli/a1a1c5bd-c380-4222-a526-678a3f50823d` (`scripts/kiro-sesi.sh "Task P9-48"`)
- **Credits:** **18.93** (`/usage` kiroween-26: 989.25 → 1008.18 of 4000)
- **Kiro features used:** spec-driven work against `.kiro/specs/hadir/tasks.md` task 28 (Kiro ticked it), requirements R12, custom agent
  `rangka` with steering files and the design brief `docs/REKA.md`; agent hook `postToolUse` on each write (leftover vitest runs
  stopped by PID afterwards).
- **Prompt (summary; full text in the session transcript):** (1) `KerangkaAplikasi` gains `lebarPenuh` (+ tests) and
  `LayoutOrganisasiApp` passes it to the member shell; (2) one Hadir layout module with thin callers for the two route groups, shared
  error/loading bodies; (3) projector: the kod is the largest thing at 1920 × 1080, full width, stacks at 320; no kod in server HTML;
  (4) the "Hadir" check-in action sticky above the bottom bar on a phone, in flow from 1024 px, never covering the field or result;
  (5) 320 px / iPhone 13: no overflow, 44 px targets, visible focus ring; rail and ≤ 960 px content from 1024 px; (6) a link back to
  the sesi list on the refusal panels of the projector and `sesi/baharu`; (7) a `[locale]/[...lainnya]` catch-all in Hadir and
  Tempah so an unknown path renders the localised not-found; (8) `e2e/hadir_susun.py` checks (a)–(g).
- **Files written by Kiro:** `packages/ui/src/kerangka/{KerangkaAplikasi.tsx,KerangkaAplikasi.test.tsx,kerangka.module.css}`,
  `packages/aplikasi/src/kulit/{LayoutOrganisasiApp.tsx,LayoutOrganisasiApp.test.tsx}`, `packages/ui/src/komponen/fokusTampak.ts`
  (a sticky band marked `data-pita-bawah` counts as part of the bottom edge when scrolling a field or result into view),
  `apps/hadir/src/kerangka/{LayoutHadir.tsx,RalatHadir.tsx,MemuatHadir.tsx}`, `apps/hadir/src/app/[locale]/o/[slug]/(biasa)/{layout,error,loading}.tsx`
  (now thin), `(penuh)/{layout,error,loading}.tsx` (new), `(biasa)/sesi/[id]/page.tsx` and `(biasa)/sesi/baharu/page.tsx` (imports,
  refusal link), `(penuh)/sesi/[id]/paparan/page.tsx` (own full-width `main`), `apps/hadir/src/lib/halamanSesi.tsx` (refusal link),
  `apps/hadir/src/komponen/{BorangKod.tsx,borangKod.module.css,papan.module.css,TutupSesi.tsx,SenaraiKehadiran.tsx}`,
  `apps/hadir/src/app/[locale]/[...lainnya]/page.tsx`, `apps/tempah/src/app/[locale]/[...lainnya]/page.tsx`,
  `apps/hadir/mesej/{ms,en}.json` (`hadir.tiadaIzin.pulang`), `e2e/hadir_susun.py`, `.kiro/specs/hadir/tasks.md` (task 28 ticked).
- **Kiro's choices (its report):** the kod size cap goes from 10rem to 16rem and the QR column is 18rem from 1024 px; the sticky band has a
  `--kapur` background and a `--garis` top rule; checkbox and radio rows count the whole label row (≥ 44 px) as the tap target, because
  the shared 24 px `.kotak` input toggles from its label; an extra check (h) for the refusal-panel links.
- **Edited by Claude Code (orchestrator):** before the run, `git mv` of every page under `apps/hadir/src/app/[locale]/o/[slug]/` into
  the route groups `(biasa)/` and `(penuh)/sesi/[id]/paparan/` (Kiro cannot move files; URLs unchanged). After the run,
  `biome check --write` on `SenaraiKehadiran.tsx` (import order). No product code edited.

## Checks run by Claude Code (orchestrator), Node 22.23.5
- `tsc --noEmit` rc 0 in `apps/hadir`, `apps/tempah`, `packages/ui`, `packages/aplikasi`; `biome check` clean; `pagar semak` LULUS.
- vitest `packages/ui/src/{kerangka,komponen}`, `packages/aplikasi/src/kulit`, Hadir `konfig.test.ts` + `mesej.test.ts`: 194/194.
- **e2e `e2e/hadir_susun.py`** (WebKit; iPhone 13 ms, 320×640 en, 1440×900 ms, 1920×1080 en; dev :3102 on `state/p6-demo.db`,
  `e2e-` sesi deleted afterwards): **85/85, rc 0** (418 s). Measured: 320 after a wrong kod — button 520–568, band bottom 576 = bottom
  bar top 576, result 400–504 above the band; 1920 projector — kod font 256 px vs largest other text 31 px, kod box 1280 px vs QR 288 px,
  content 1680 px; 1440 — rail 240 px, content 960 px on every other page; `/en/...` unknown paths 404 with `lang="en"`, "Page not found".
- **Red control** (old `borangKod.module.css`, `papan.module.css`, `kerangka.module.css` from HEAD `249411b` and no catch-all; files
  restored afterwards): **rc 1, 6/85 failed** — (d) ×3 (320 after a wrong kod: old button bottom 606.9 > bottom bar top 576), (g) ×2
  (`lang="ms"`, "Halaman tidak dijumpai" on `/en`), (f) (kod font 147 px, kod box 688 px).
- Regressions, one suite at a time: `e2e/hadir_paparan.py` 42/42 (the projector moved route group), `e2e/hadir_daftar.py` 42/42 (sticky band on the check-in page), `e2e/hadir_kehadiran.py` 39/39 (the sesi page imports the close action from `(penuh)`). Running two suites at once is invalid: each suite's
  cleanup deletes every `e2e-` sesi, including the other suite's (seen as denyut 404s) — run them one after the other.
- Tempah catch-all: `curl /en/tiada-e2e` on the Tempah dev server answers 404 with the English not-found text.

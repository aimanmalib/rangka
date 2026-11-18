# P7-13 — Tempah task 18: approval queue, "my bookings", cancel

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T02:22:57Z → 2026-11-18T03:04:48Z, one run in the background (host load average 23 → 110 during the run)
- **Kiro session:** `~/.kiro/sessions/cli/5bf3518c-3b8c-43a3-b7ef-66ceeb9cfc3f` (`scripts/kiro-sesi.sh "Task P7-13"` before `/usage`)
- **Credits:** **20.38** (`/usage` kiroween-26: 278.12 → 298.50 of 4000)
- **Kiro features used:** spec-driven task (task 18 ticked by Kiro; R9, R10, P9), custom agent `rangka`, agent hooks (55 `postToolUse`
  lines + the `stop` hook), allow-listed shell.
- **What the hooks caught:** at 02:30 the vitest hook failed Kiro's own new test `src/domain/senarai.test.ts` ("an end after local
  midnight": expected `24:00`, received `00:00`). Kiro then dropped its special case and reused the existing `formatMinit` instead of
  writing a second time formatter. 74 other "problems" lines are 5 s / 30 s / 60 s timeouts of the older DB property tests while the
  shared host was at load 40–110; the same files pass when run alone (see checks). Final hook lines:

```text
2026-11-18T03:02:47.448Z selepas-tulis apps/tempah/src/app/[locale]/o/[slug]/kelulusan/page.tsx [kait] vitest apps/tempah: OK
2026-11-18T03:02:48.779Z selepas-tulis apps/tempah/src/servis/kelulusan.test.ts [kait] vitest apps/tempah: OK
2026-11-18T03:07:10.556Z tamat [kait] i18n: OK
[kait] typecheck: OK
```

- **Files written by Kiro:**
  - New: `apps/tempah/src/servis/tempahanKelulusan.ts` (`senaraiKelulusan` — waiting and approved-not-started lists with the booker
    name, role checked with `pastikanIzin(…, "urusSemua")` before any row is read; `bilMenunggu` for the tab count),
    `servis/statusBorang.ts` (shape check → `ubahStatus` → serialisable result; `RalatAkses` → `ralat.tiadaAkses`),
    `servis/kelulusan.test.ts`, `domain/keputusan.ts` (+ test with a fast-check property: every accepted body targets one of the three
    allowed statuses and keeps the reason within the limit), `domain/senarai.ts` (+ test; upcoming/past split, local range),
    `app/[locale]/o/[slug]/status/tindakan.ts` (server action; reads the session with `muatKonteksOrg`, revalidates grid, `saya`,
    `kelulusan`), pages `app/[locale]/o/[slug]/saya/page.tsx` and `kelulusan/page.tsx` (refusal panel for non-pentadbir, no query),
    `kerangka/TabOrg.tsx` (+ css), `komponen/{PenyediaNotis,TindakanBaris,BarisTempahan,BahagianSenarai,LencanaStatus}.tsx` (+ css).
  - Changed: `apps/tempah/konfig.json` + `src/konfig.ts` (`tetapan.borang.panjangSebabMaks`, `tetapan.senarai.{hadTempahanSaya,hadKelulusan}`),
    `src/servis/tempahan.ts` (re-exports), `app/[locale]/o/[slug]/page.tsx` (tab row), `mesej/{ms,en}.json`, `.kiro/specs/tempah/tasks.md`.
- **Edited by Claude Code (orchestrator):** this log, `kredit.tsv`, D26 in `docs/02-DECISIONS.md`, and the approval-flow e2e
  (`e2e/tempah_kelulusan.py` + the `--aliran` switch in `e2e/tempah-bar-geometri.py`; test code, not product code). No product code.

## Checks run by Claude Code (orchestrator)
- New and changed test files alone (`keputusan`, `senarai`, `kelulusan`, `konfig`, `status`, `tempahanBaca`): 6 files, 51 tests pass
  (`--testTimeout=60000`); `pnpm -s typecheck`, `pnpm -s lint`, `semak-i18n` (0 problems) pass.
- `pagar semak` failed: `kerangka/tabOrg.module.css` repeated the type-filter chip block — and on screen the tabs looked exactly like
  the filter chips. Sent back to Kiro (P7-14) with two other review points.
- WebKit approval flow, before P7-14: 16/16 green (see P7-14 for the final run and the figures).

## Prompt

The prompt text is kept verbatim below.

```text
Task P7-13 (Rangka): implement task 18 of `.kiro/specs/tempah/tasks.md` — the approval workflow screens in `apps/tempah`. Requirements R9 (approve, reject with optional reason, cancel own or any, status + reason visible to the booker) and R10 (server enforcement, UI hides what the role cannot do); property P9. Tasks 14–17 are done: `muatKonteksOrg(slug)` gives the org, member, role and org settings (time zone `tetapan.zonMasa`); `domain/izin.ts` gives `kebenaran` (`batalSendiri`, `urusSemua`, `lihatNama`); `servis/tempahan.ts` `ubahStatus` already enforces the legal edges, the not-started rule, access (`RalatAkses`) and writes the audit entry; `servis/tempahanBaca.ts` `senaraiTempahanSaya` returns the user's own rows with status and `sebab_tolak`. Do NOT start task 19 or 20, and do NOT touch the day grid booking bar (`komponen/PapanTempah.tsx`, `BarTempah.tsx`, `barTempah.module.css`, `tatal.ts`, `GridSlot.tsx`) — its geometry is locked by an e2e check.

What to build:
1. Read service for the approval screen in `src/servis/` (new small file, re-exported like `tempahanBaca`): `senaraiKelulusan(db, { organisasiId, aktorId, sekarang, had })` returning two lists for the organisation: `menunggu` (status `menunggu`, not started, soonest start first) and `akanDatang` (status `diluluskan`, not started, soonest first), each row with id, sumber names (ms/en), start, end, title, note, and the booker's display name. Only a role with `urusSemua` may call it: otherwise throw `RalatAkses` (check the role BEFORE reading rows, like `ubahStatus`). Use the existing index (organisasi_id, status, mula); `had` from config, not a literal.
2. Server action file `src/app/[locale]/o/[slug]/status/tindakan.ts` (or next to the existing `tindakan.ts` if it stays < 300 lines): `ubahStatusTindakan(slug, locale, mentah)` reads the session itself with `muatKonteksOrg` (never trusts role or user id from the client), validates the untrusted body in a pure `src/domain/` module (id is a non-empty string of bounded length; `ke` is one of `diluluskan`, `ditolak`, `dibatalkan` — never `menunggu`; `sebab` optional, trimmed, max length from `konfig.json` `tetapan.borang.panjangSebabMaks` through `konfig.ts` + its zod schema), calls `ubahStatus` with `sekarang = new Date()`, maps `RalatAkses` to the translated access error key, returns a serialisable result (ok + new status, or error key + values), and revalidates the grid, "my tempahan" and approval paths for that locale on success.
3. Page `/[locale]/o/[slug]/saya` ("My bookings" / "Tempahan saya"): the user's own tempahan from `senaraiTempahanSaya` (cap from config), grouped "Upcoming" and "Past"; each row shows sumber name in the current locale, local date and time range in the org zone (reuse the existing formatting helpers in `domain/paparan.ts` / `@rangka/teras`, do not write a second formatter), title, a status label (text always; colour only as a support, using existing tokens: `--pensel` tint for menunggu, the green tint for diluluskan, `--semak` for ditolak, `--lembut` for dibatalkan), and the rejection reason when `ditolak`. A cancel button only when the row is `menunggu` or `diluluskan`, has not started, and the role has `batalSendiri`; cancelling asks for confirmation inline (second tap "Confirm cancel" / "Sahkan batal", or a native `<dialog>`; no browser `confirm()`), then calls the action and shows the translated result in an `aria-live` region. Empty state with `KeadaanKosong` and a link to the day grid.
4. Page `/[locale]/o/[slug]/kelulusan` ("Approvals" / "Kelulusan") for pentadbir only: a non-pentadbir sees a refusal panel with no data (the service throws anyway). Section "Waiting" lists `menunggu` rows with booker name, sumber, time, title, note, and two actions: Approve, and Reject which reveals an optional reason textarea (with visible character limit from config) and a confirm button. Section "Upcoming approved" lists `diluluskan` rows with a Cancel action (inline confirm as above). After an action the row leaves the list (revalidate) and a translated notice is announced. A clash on approval (`ralat.tempah.bertindih`, if the service returns it) shows its translated message.
5. Navigation inside the org pages: a small tab row component (new file in `src/kerangka/`, links from `@/i18n/navigation`, `aria-current="page"` on the active one) placed at the top of the content of the day grid page, `saya` and `kelulusan`: "Day" / "Hari", "My bookings" / "Tempahan saya", and "Approvals" / "Kelulusan" only for a role with `urusSemua`, with the waiting count shown as text (e.g. "Approvals (3)") when > 0. Do NOT use the shell's `nav` prop / `NavRangka` bottom bar in this task (task 20 decides the rail and bottom bar; the booking bar geometry assumes no bottom nav). Tabs: ≥ 44 px targets, wrap or scroll inside themselves at 320 px without page overflow.
6. Texts: every new string in `apps/tempah/mesej/{ms,en}.json` (identical keys, natural BM, e.g. "Luluskan", "Tolak", "Sebab (pilihan)", "Batalkan tempahan", "Sahkan batal", "Tempahan diluluskan.", "Tempahan ditolak.", "Tempahan dibatalkan."), reuse the existing `status.*` labels and `ralat.tempah.*` keys; no text in code. CSS in new small modules, tokens only (no raw hex, no new colours; add a missing token to the shared tokens if needed), no `backdrop-filter`, no `filter: blur`, no animation beyond a short opacity/colour transition disabled under `prefers-reduced-motion`. Cards/rows readable at 320 px; buttons ≥ 44 px; visible `--pensel` focus ring. Design follows `docs/REKA.md` (calm, paper-like, measured lines); no generic card grid.

Tests (vitest):
- `senaraiKelulusan`: staf and pengguna get `RalatAkses`; only not-started rows of the right status of THIS organisation appear (another org's rows never do); ordering soonest first. Use the fixtures in `src/ujian/fixture.ts`; never assert seed values or default setting numbers.
- The pure body validator: refuses `menunggu`, unknown status, empty or oversized id, oversized reason (limit passed in, not read from the real config), accepts trimmed reason; a small fast-check property: every accepted body has `ke` in the three allowed values and `sebab` within the limit.
- The action's service path (a helper in `src/servis/` that the action calls, like `tempahanBorang.ts`, so it is testable without Next): staf cancels own `menunggu` → `dibatalkan`; staf cannot approve (translated access error); pentadbir rejects with reason → `ditolak` with the reason visible in `senaraiTempahanSaya`; a started tempahan cannot be cancelled. DB tests keep `numRuns` small and set an explicit `timeout`.
- Message keys: ms and en identical (the existing i18n check covers it).

Rules: import from packages, never copy code between apps (duplicate-code gate). Every file under 300 lines (split if needed). Shell: one allow-listed command per call, no `;`, `&&` or pipes; `biome --write` is not allowed, fix formatting by editing. Run `pnpm -s vitest run --project @rangka/tempah`, `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`; fix until all pass. Tick task 18 in `tasks.md` when they pass. List every file you created or changed, and any file that is now unused (you cannot delete files).
```

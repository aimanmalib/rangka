# P7-15 — service fix: a booking range that crosses a clock change is rejected (property P1 counterexample)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T03:42:23Z → 2026-11-18T03:51:42Z
- **Kiro session:** `~/.kiro/sessions/cli/527c56c8-9522-4e8f-a0cf-ee18736380af` (`scripts/kiro-sesi.sh "Task P7-15"` before `/usage`)
- **Credits:** **2.41** (`/usage` kiroween-26: 300.24 → 302.65 of 4000)
- **Kiro features used:** custom agent `rangka`, spec (`.kiro/specs/tempah/design.md` updated by Kiro), agent hooks (`postToolUse` vitest on every write), allow-listed shell.

## Diagnosis (Claude Code, before the session)
Replaying P1 with `seed: -374600417, path: "13:1:2:2:2:2:2:2:2:2:2:3:4:8:8:7:7"` failed at line 107 (`expect(hasil.ok).toBe(diterima)`,
expected false, received true): zone `America/New_York`, day `2030-03-10`, slot 30, max 30, create 01:30–03:00. The service accepted
it: both ends exist, both on slot boundaries, real length 30 min (06:30Z → 07:00Z). The model rejected it (90 wall minutes > 30).
The range holds wall slots `janaSlot` never offers, so the service was wrong, not the model.

## Hook lines (KAIT_LOG)
```text
2026-11-18T03:43:14.561Z selepas-tulis .kiro/specs/tempah/design.md [kait] no check applies
2026-11-18T03:49:37.858Z selepas-tulis apps/tempah/src/ujian/servis.ts [kait] vitest apps/tempah: OK
2026-11-18T03:49:40.751Z selepas-tulis apps/tempah/src/servis/tempahan.ts [kait] vitest apps/tempah: OK
2026-11-18T03:49:42.853Z selepas-tulis apps/tempah/src/domain/waktu.test.ts [kait] vitest apps/tempah: OK
2026-11-18T03:49:48.568Z selepas-tulis apps/tempah/src/ujian/servis.ts [kait] vitest apps/tempah: OK
2026-11-18T03:49:50.153Z selepas-tulis apps/tempah/src/domain/waktu.ts [kait] vitest apps/tempah: OK
2026-11-18T03:49:53.049Z selepas-tulis apps/tempah/src/servis/tempahan.test.ts [kait] vitest apps/tempah: OK
2026-11-18T03:49:54.660Z selepas-tulis apps/tempah/src/domain/waktu.test.ts [kait] vitest apps/tempah: OK
2026-11-18T03:49:55.354Z selepas-tulis apps/tempah/src/servis/tempahan.ts [kait] vitest apps/tempah: OK
2026-11-18T03:51:57.655Z selepas-tulis apps/tempah/src/servis/tempahan.test.ts [kait] vitest apps/tempah: OK
```

## Files written by Kiro
- `apps/tempah/src/domain/waktu.ts` — `julatTanpaUbahJam(mula, tamat, mulaMinit, tamatMinit)`.
- `apps/tempah/src/domain/waktu.test.ts` — unit tests (New York spring-forward and fall-back, Kuala Lumpur).
- `apps/tempah/src/servis/tempahan.ts` — check right after both `tempatanKeUtc` calls → `ralat.tempah.masaTidakSah`.
- `apps/tempah/src/servis/tempahan.test.ts` — regression tests: 01:30–03:00 on 2030-03-10 and 00:30–02:00 on 2030-11-03 rejected
  with nothing stored; 03:00–03:30 accepted (control).
- `apps/tempah/src/ujian/servis.ts` — `tanpaUbahJam` calls the domain function (same signature).
- `.kiro/specs/tempah/design.md` — atomic booking algorithm step 3 states the rule.
- Kiro's own note: a range that is both backwards and crosses a clock change may now get `masaTidakSah` instead of `julatSongsang`
  (both are rejections; the plain backwards test still passes).

## Edited by Claude Code (orchestrator)
This log, `kredit.tsv`, D27. No product code.

## Checks run by Claude Code (orchestrator)
- **Red:** with only the new service line removed, `vitest run --project @rangka/tempah src/servis/tempahan.test.ts` →
  `Tests 2 failed | 26 passed (28)`: "rejects 01:30–03:00 on the spring-forward day although the real length is one slot" and
  "rejects 00:30–02:00 on the fall-back day" (`expected { ok: true, … } to deeply equal { ok: false, … }`).
- **Green:** P1 replayed with the failing seed and path → `Tests 1 passed (1)`; waktu.test, tempahan.test, P1, tempahan.property,
  slot.property → `Test Files 5 passed (5)`, `Tests 58 passed (58)`.
- `pnpm -s typecheck` (Done), `pnpm -s lint` (biome: 320 files, no fixes), `semak-i18n` (0 problems), `pagar semak` LULUS.

## Prompt

```text
Task P7-15 (Rangka): fix a real service bug in `apps/tempah` found by property P1 (`src/servis/tempahan.model.property.test.ts`). Do NOT touch any UI file (`src/komponen/**`, `src/app/**`, `src/kerangka/**`) and do not change the P1 test file or its model.

Measured by the orchestrator (replayed with `seed: -374600417, path: "13:1:2:2:2:2:2:2:2:2:2:3:4:8:8:7:7"`, fails on every run): zone `America/New_York`, day `2030-03-10` (US spring-forward, 02:00–03:00 local does not exist), slot 30 min, max length 30 min, approval off. `buatTempahan` with `mulaSlot = 90` (01:30) and `tamatSlot = 180` (03:00) is ACCEPTED: both ends exist, both are on slot boundaries, and `semakHad` measures the length as `tamat - mula` in real time = 30 min (01:30 EST = 06:30Z, 03:00 EDT = 07:00Z), so the 30-min limit passes. But the range covers the wall-clock slots 01:30–02:00 and 02:00–02:30, 02:30–03:00, which `janaSlot` never offers (R4: a local time that does not exist produces no slot; design: a slot is offered only if `tamat - mula` equals the slot length). The service must only accept ranges made of slots the grid can offer. The same hole exists on the autumn fall-back day (e.g. `2030-11-03` New York: 01:00–02:00 local happens twice, so `00:30`–`02:00` is 90 wall minutes but 150 real minutes (00:30 EDT = 04:30Z, 02:00 EST = 07:00Z), and the slot 01:30–02:00 is not offered).

Fix:
1. In `src/domain/waktu.ts` add a pure exported function, e.g. `julatTanpaUbahJam(mula: number, tamat: number, mulaMinit: number, tamatMinit: number): boolean` = true when the real length in ms equals the wall-clock length (`(tamatMinit - mulaMinit) * 60_000`), with a short doc comment (a range that crosses a clock change contains a slot `janaSlot` does not offer). Unit tests in `src/domain/waktu.test.ts`: New York 2030-03-10 01:30–03:00 → false, 00:30–01:30 → true, 03:00–04:00 → true; New York 2030-11-03 00:30–02:00 → false, 02:00–03:00 → true; `Asia/Kuala_Lumpur` any day → true. Use `tempatanKeUtc` to get the instants.
2. In `src/servis/tempahan.ts` `buatTempahan`, right after both `tempatanKeUtc` calls return non-null, return `gagal("ralat.tempah.masaTidakSah")` when `julatTanpaUbahJam(...)` is false (existing message: "This time does not exist on the chosen date because of a clock change." — keep it; no new message key). Nothing is written in that case.
3. Regression tests in `src/servis/tempahan.test.ts` next to the existing "rejects a local time that does not exist (spring-forward gap)" test, same style (`sediakanOrg` with `zon: "America/New_York"`, `waktuSemuaHari()`, a settings fixture whose slot is 30 and max length 30 — build it from the existing fixture helpers, do not hard-code demo data): (a) 2030-03-10 01:30–03:00 → `{ ok: false, ralat: "ralat.tempah.masaTidakSah" }` and 0 tempahan stored; (b) 2030-11-03 00:30–02:00 with max length large enough (e.g. 180) → same rejection; (c) 2030-03-10 03:00–03:30 → accepted (control). Use `sekarang` before the day.
4. `src/ujian/servis.ts` has `tanpaUbahJam(tarikh, mulaMinit, tamatMinit, zon)`; make it call the new domain function (keep its signature so callers do not change) so the rule lives in one place.
5. In `.kiro/specs/tempah/design.md`, "Atomic booking algorithm" step 3: add that a range whose real length differs from its wall-clock length (it crosses a clock change) is rejected as `masaTidakSah`.

Rules: one allow-listed command per shell call, no `;`, `&&` or pipes; no `biome --write`. Run `pnpm -s vitest run --project @rangka/tempah src/domain/waktu.test.ts src/servis/tempahan.test.ts src/servis/tempahan.model.property.test.ts`, `pnpm -s typecheck`, `pnpm -s lint`; fix until all pass. List every file you changed.
```

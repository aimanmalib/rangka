# P8-7 — Tempah: P6 property generator no longer builds a widened range across a clock change

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T12:03:49Z → 2026-11-18T12:10:14Z (rc 0), one run in the background.
- **Kiro session:** `~/.kiro/sessions/cli/ea1821aa-4815-4281-8880-0e3264e13580` (`scripts/kiro-sesi.sh "Task P8-7"` before `/usage`)
- **Credits:** **1.40** (`/usage` kiroween-26: 401.07 → 402.47 of 4000)
- **Kiro features used:** custom agent `rangka`, agent hooks (2 `postToolUse` vitest runs on the written file: `vitest apps/tempah: OK`;
  `stop` hook `i18n: OK`, `typecheck: OK`), allow-listed shell (Kiro ran the property file, `pnpm -s typecheck`, `pnpm -s lint`;
  `wc` was denied as not allow-listed, it counted lines with grep instead).
- **Why:** the P8-6 hook run found a real counterexample in "P6 limits > rejects a request that breaks one limit…": seed
  `-122911645`, `Europe/London`, `hari0` 2027-10-13, `anjak` 342 → planned date 2027-10-31 (UK clock change), violation
  `luarWaktuOperasi` with `tamatSlot: 24 * 60`. The widened range spans 02:00, so the service correctly answers
  `masaTidakSah` first (D27); the test expected `luarWaktuOperasi`. Test bug, not a service bug.
- **File written by Kiro:** `apps/tempah/src/servis/tempahan.property.test.ts` only —
  - the `luarWaktuOperasi` case now requires `tanpaUbahJam(asas.tarikh, minta.mulaSlot, minta.tamatSlot, d.zon)` for the WIDENED
    range (covers the old "both ends exist" check too); expectation unchanged, still one key per case;
  - Kiro checked the other cases against the order of checks in `buatTempahan` and added no guard: `panjangMaks`
    (`rancangTanpaHad` → `rancang` already checks `[0, tamat]`), `hariKeHadapan` (already guarded), `masaLepas` (planned
    range reused), `sempadanSlot` / `julatSongsang` (move an end by less than one slot inside `[0, tamat]`);
  - new regression `it` "seed -122911645: …": the exact counterexample plans 2027-10-31, `tamatSlot: 24 * 60` →
    `ralat.tempah.masaTidakSah`, no tempahan row, no audit row, and `tanpaUbahJam(…, 24 * 60, "Europe/London")` is false.
- **Edited by Claude Code (orchestrator):** this log, `kredit.tsv`, D32. No product or test code.

## Checks run by Claude Code (orchestrator), Node 22
- **Red before** (old file + `seed: -122911645` added for the run only): `Property failed after 44 tests`, counterexample above,
  `Expected: "ralat.tempah.luarWaktuOperasi"` / `Received: "ralat.tempah.masaTidakSah"`, 1 failed.
- **Green after**, same seed: `Tests 1 passed | 5 skipped (6)`. Whole file (default seed): `6 passed (6)`. One extra run of the
  limits property with `numRuns: 400` (temporary, reverted): passed, no other counterexample.
- `pnpm -s typecheck` rc 0; `pnpm -s lint` (353 files, no fixes); `pagar semak` LULUS.

## Prompt

The prompt text is kept verbatim below.

```text
Task P8-7 (Rangka): fix the generator of the P6 property test in `apps/tempah/src/servis/tempahan.property.test.ts`, test "P6 limits > rejects a request that breaks one limit with the key of that rule and writes nothing". This is a TEST bug, not a service bug: do not change `src/servis/tempahan.ts` or `src/domain/waktu.ts`.

Counterexample found by a hook run (reproduced by the orchestrator with `seed: -122911645`): zone `Europe/London`, `hari0` `2027-10-13`, `anjak` 342, `hariKeHadapan` 107, slot 10, max 10, violation `luarWaktuOperasi`, `varian` true. The planned date is 2027-10-31 (UK clock change). The `luarWaktuOperasi` case widens the planned range to `tamatSlot: 24 * 60` (or `mulaSlot: -slot`), and the widened range now spans the 02:00 clock change, so the service correctly answers `ralat.tempah.masaTidakSah` first (rule from D27 / P7-15: `julatTanpaUbahJam` — a range whose real length differs from its wall-clock length is refused before the opening-hours check). The test expects `ralat.tempah.luarWaktuOperasi`. Expected: received `ralat.tempah.masaTidakSah`.

Read before writing: the test file, `src/ujian/servis.ts` (`tanpaUbahJam`, `rancang`, `rancangTanpaHad`), and in `src/servis/tempahan.ts` the order of checks in `buatTempahan` (around lines 95-110) and `src/domain/waktu.ts` `julatTanpaUbahJam`.

What to do:
1. In the `luarWaktuOperasi` case, replace the precondition with one that also requires the WIDENED range to have no clock change: `fc.pre(tanpaUbahJam(asas.tarikh, minta.mulaSlot, minta.tamatSlot, d.zon))` (`tanpaUbahJam` already returns false when either end does not exist locally, so it covers the current `tempatanKeUtc(...) !== null` checks). Check the other cases the same way: any case that changes the date (`hariKeHadapan` already uses `tanpaUbahJam`) or the start/end minutes (`sempadanSlot`, `julatSongsang`, `panjangMaks` via `rancangTanpaHad`) must not be able to produce a range across a clock change whose expected key is something other than the key the service returns first. Only add a precondition where the order of checks in `buatTempahan` actually lets `masaTidakSah` win; explain each one in a short comment. Do not weaken any expectation and do not accept two keys for one case.
2. Add a separate regression test in the same file (a plain `it`, not a property): the exact counterexample above, built with `sediakan` / `rancang` / `paramBuat` from the generated-scenario shape (`Dasar` literal with the values above, `jenisSumber: [{ kunci: "a", label: { ms: "a", en: "a" } }]`, `perluKelulusan: false`, `julat: { mulaIdx: 0, bilSlot: 1 }`), asserting two things: (a) the widened range `tamatSlot: 24 * 60` on that date is refused with `ralat.tempah.masaTidakSah` and writes nothing (pins the D27 rule on the real counterexample), and (b) the fixed generator's precondition `tanpaUbahJam(asas.tarikh, asas.mulaSlot, 24 * 60, "Europe/London")` is false for that date, so the property can no longer generate it. Name it so it is clear it is the seed -122911645 regression.
3. Keep `numRuns` and timeouts as they are. Keep the file under 320 lines; if a helper is needed put it in `src/ujian/servis.ts`.

When done run `pnpm -s vitest run apps/tempah/src/servis/tempahan.property.test.ts` (it may take 1-3 minutes on the shared host), `pnpm -s typecheck` and `pnpm -s lint`, and report the files you changed and any check that failed. One allow-listed command per call (no `;`, `&&` or pipes).
```

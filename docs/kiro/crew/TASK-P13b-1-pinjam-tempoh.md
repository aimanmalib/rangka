# Task P13b — Pinjam: loan due dates and loan status (pure domain module)

Repository: the current working directory `/home/claude/rangka` (Rangka skeleton + apps), branch `crew/p13b-pinjam-tempoh`.
Work ONLY in `apps/pinjam/` and `.kiro/specs/pinjam/` (plus `pnpm-lock.yaml` from the dependency add). Never read, search or
run commands outside `/home/claude/rangka` — do not search the home folder; every file named below exists in this repository.
Read first: `.kiro/steering/*.md`, `.kiro/specs/pinjam/requirements.md`, `packages/teras/src/waktu/hari.ts`,
`packages/teras/src/waktu/zon.ts` (time-zone helpers you must reuse — do not write a second time-zone library).

Rules: TypeScript strict, no `any`. Identifiers in Malay like the rest of the repo. No hard-coded numbers an owner may
change — they live in `apps/pinjam/konfig.json` under `tetapan`. No new UI, no database tables, no new messages.
Do not touch other apps or packages. Do not delete or rename files. Commit messages in English, prefixed `P13b crew:`.

## Step 1 — Requirement R4 in the Pinjam spec
In `.kiro/specs/pinjam/requirements.md` add `## R4 — Loan period and status (domain only)` in EARS style, before "Out of scope":
- WHEN a loan starts on a local date D in the organisation time zone with a loan period of N days THEN the due instant SHALL be the
  END of local day D + N (exclusive end = start of day D + N + 1), computed with the skeleton time-zone helpers, correct across DST changes.
- N SHALL default to `tetapan.pinjaman.hariLalai` and SHALL be rejected when it is not an integer in 1 … `tetapan.pinjaman.hariMaks`
  (both in `apps/pinjam/konfig.json`).
- A loan SHALL have exactly one status at an instant T: `dipulangkan` when it has a return instant ≤ T, otherwise `lewat` when T ≥ the
  due instant, otherwise `dipinjam`.
- Days overdue SHALL be 0 unless the status is `lewat`, and then the number of local days from the due date to T's local date, at least 1.
Also, in "Out of scope", change "borrowing, returns and due dates" so it says due-date and status RULES are now in R4 but storage
and screens are still out of scope. Keep the rest of the file unchanged.

## Step 2 — Config and module
- `apps/pinjam/konfig.json`: add `"pinjaman": { "hariLalai": 7, "hariMaks": 30 }` inside `tetapan`; expose it typed from `apps/pinjam/src/konfig.ts`.
- `apps/pinjam/src/domain/tempoh.ts`: pure functions, no `Date.now()` (the current instant is a parameter):
  `hariPinjamSah(hari, had)`, `tarikhPulang(mulaTarikh: string /* YYYY-MM-DD */, hari: number, zon: string)` → due instant (ms) or null when
  input is invalid, `statusPinjaman(pinjaman, sekarang)` → `"dipinjam" | "lewat" | "dipulangkan"`, `hariLewat(pinjaman, sekarang, zon)`.

## Step 3 — Tests
- Add `"test": "vitest run"` to `apps/pinjam/package.json` and `fast-check` 4.10.2 as a devDependency (same version as apps/tempah),
  installed with `pnpm --filter @rangka/pinjam add -D fast-check@4.10.2`.
- `apps/pinjam/src/domain/tempoh.test.ts`: examples (normal day, period 1, period at `hariMaks`, invalid period 0 / 31 / 1.5, invalid date,
  a DST change in `America/New_York` 2030-03-10 where the local day is 23 hours, returned before due, returned after due).
- `apps/pinjam/src/domain/tempoh.property.test.ts` (fast-check, numRuns ≤ 200): (P1) exactly one status for every instant; (P2) the
  due instant is the start of a local day in the zone (local reading 00:00) and strictly after the loan start date; (P3) status is
  monotonic in time for an unreturned loan (`dipinjam` never follows `lewat`); (P4) days overdue is 0 iff status is not `lewat`.
- Verify: `pnpm --filter @rangka/pinjam exec vitest run` and `pnpm --filter @rangka/pinjam typecheck` pass, and `pnpm biome check apps/pinjam` is clean.

# Task P13b-2 — Pinjam: example tests for the loan period module

Repository: the current working directory `/home/claude/rangka`. Work ONLY on the one new file named below. Never read, search
or run commands outside `/home/claude/rangka`. Do not change `apps/pinjam/src/domain/tempoh.ts` unless a test proves it wrong;
if it does, say so in your result and make the smallest fix.

Read: `apps/pinjam/src/domain/tempoh.ts`, `apps/pinjam/src/domain/tempoh.property.test.ts` (same style), `apps/pinjam/src/konfig.ts`,
`.kiro/specs/pinjam/requirements.md` (R4).

## Step 1 — Example tests
Create `apps/pinjam/src/domain/tempoh.test.ts` (vitest, English test names, Malay identifiers, no `any`). Read limits from
`tetapanPinjaman` in `../konfig`, never repeat the configured numbers as literals. Fixed dates in 2030, never the real clock. Cases:
- `tarikhPulang`: a normal loan in `Asia/Kuala_Lumpur` (start 2030-06-03, period 7 → the instant of 2030-06-11 00:00 local, i.e.
  `Date.UTC(2030, 5, 10, 16)`); period 1; period = `hariMaks`; invalid period 0, 1.5 and −1 → null; invalid date `2030-02-30` → null;
  the `America/New_York` spring change: start 2030-03-08, period 1 → due = start of local 2030-03-10, and start 2030-03-09, period 1 →
  due = start of 2030-03-11, and the difference between those two due instants is 23 hours.
- `hariPinjamSah`: 1 and `hariMaks` true; 0, `hariMaks + 1`, 1.5, NaN false.
- `statusPinjaman`: one millisecond before due = `dipinjam`; exactly at due = `lewat`; returned before due and read after due =
  `dipulangkan`; returned after due and read between due and return = `lewat`.
- `hariLewat`: 0 while `dipinjam`; 1 on the first local day after the due date (including 00:00 exactly at due); 3 two days later
  at 23:59 local; 0 once returned.
Verify by running `pnpm --filter @rangka/pinjam exec vitest run` from the repository root.

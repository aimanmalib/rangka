# Sesi: pinjam tempoh example tests (P13b-2, task 3/7)

- Added `apps/pinjam/src/domain/tempoh.test.ts` with the `tarikhPulang` block (KL, period 1, hariMaks, invalid periods, invalid date, New York spring change with a 23 h difference).
- Limits read from `tetapanPinjaman`; no `tempoh.ts` change.
- Task 5: added the `statusPinjaman` block (dipinjam at due - 1 ms, lewat at due, dipulangkan, lewat before a late return).
- Tests not run in this task (shell was refused by policy); the run is task 7.

# Tasks — pinjam-stok

Property numbers (S1…S7) refer to `design.md`. Tests are written before the code they check.

- [x] 1. Setting: add `unitMaks: 5` to `tetapan.pinjaman` in `apps/pinjam/konfig.json` and `unitMaks` to `TetapanPinjaman` in `apps/pinjam/src/konfig.ts`.
  - _Requirements: R3_
- [x] 2. Unit tests `apps/pinjam/src/domain/stok.test.ts` for the edges in the design (they fail until task 3).
  - _Requirements: R1, R2_
- [x] 3. `apps/pinjam/src/domain/stok.ts`: `PinjamanStok`, `stokTersedia`, `bolehPinjam`.
  - _Requirements: R1, R2_
- [x] 4. Property tests `apps/pinjam/src/domain/stok.property.test.ts` for S1 to S7.
  - _Requirements: R1, R2, R3_
  - _Properties: S1, S2, S3, S4, S5, S6, S7_
- [x] 5. Run `pnpm -s vitest run apps/pinjam` and `pnpm -s typecheck`; both pass.
  - _Requirements: R1, R2, R3_

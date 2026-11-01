# P3-10 — Baiki: ralat waktu operasi dari pelayan tidak pernah dipaparkan

- Alat: kiro-cli `claude-haiku-4.5`, akaun pemilik · 08:57:18–08:57:39 UTC · kredit 0.21 (48.90 → 49.11, `/usage`).
- Punca (ditemui semasa uji P3-9): pelayan memulangkan medan `waktuOperasi.isn.tutup`, borang mencari `waktuOperasi.isn` → waktu
  `25:99` disimpan gagal tanpa sebarang mesej.
- Fail disentuh (Kiro): `tetapan/ralatMap{,.test}.ts` (baharu, dipindah dari `BorangTetapan.tsx`), `tetapan/BorangTetapan.tsx`.
- Pembaikan kecil pembina: `kunci_medan` → `kunciMedan`; import jenis tidak dipakai dalam ujian.
- Bukti: ujian `ralatMap.test.ts` MERAH atas `buatRalatMap` lama (3 gagal), hijau selepas (vitest laman 17 lulus); WebKit: `25:99` →
  2 medan `aria-invalid` + mesej "Waktu mesti dalam format HH:MM (24 jam)…".

## Prompt

```text
Small bug fix, do not run commands, only edit/create the files named. TypeScript strict, no `any`.
Bug: server errors for opening hours have medan like "waktuOperasi.isn.tutup" (zod path joined with "."), but MedanWaktu looks up ralatMap["waktuOperasi.isn"], so the error is never shown.
1. NEW apps/laman/src/app/[locale]/o/[slug]/tetapan/ralatMap.ts — move `RalatMap` type and `buatRalatMap(ralat: Array<{ medan: string; kunci: string }>): RalatMap` here from BorangTetapan.tsx and export them. Rule: a medan starting with "waktuOperasi." is shortened to its first two segments ("waktuOperasi.isn.tutup" → "waktuOperasi.isn"); for every key the FIRST error wins (do not overwrite).
2. apps/laman/src/app/[locale]/o/[slug]/tetapan/BorangTetapan.tsx — delete the local RalatMap/buatRalatMap and import them from "./ralatMap".
3. NEW apps/laman/src/app/[locale]/o/[slug]/tetapan/ralatMap.test.ts (vitest): "waktuOperasi.isn.tutup" maps to key "waktuOperasi.isn"; two errors on the same day keep the first kunci; "nama" stays "nama".
```

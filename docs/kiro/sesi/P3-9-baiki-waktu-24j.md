# P3-9 — Baiki semakan P3 (4): medan waktu 24 jam HH:MM, susun atur telefon

- Alat: kiro-cli `claude-haiku-4.5`, akaun pemilik · 08:55:28–08:55:44 UTC · kredit 0.16 (48.74 → 48.90, `/usage`).
- Punca: `step=60` tidak cukup — WebKit (Playwright Linux) masih melukis `8:00:00 PG`; pada 390 px nilai terpotong (`8:0(`).
  Keputusan D8: medan teks HH:MM 24 jam (`pattern` sama dengan skema pelayan), angka tabular, 16 px (tiada zum iOS).
- Fail disentuh (Kiro): `tetapan/MedanWaktu.tsx`, `tetapan/tetapan.module.css` (< 600 px: nama hari baris 1, dua medan baris 2).
- Pembaikan kecil pembina: buang `inputMode="numeric"` (papan kekunci nombor iOS tiada `:` — pengguna tidak boleh menaip waktu).
- Bukti WebKit iPhone 13: `08:00`/`17:00`/`12:15` penuh, "Hingga" sebaris dengan kedua-dua medan; 390/320/1440 tiada limpahan;
  ubah 17:00 → 16:30 → simpan → muat semula = `16:30`; simpan kali kedua tanpa ubah → log audit kekal 1 entri.

## Prompt

```text
Small fix, do not run commands, only edit the two files named.
1. apps/laman/src/app/[locale]/o/[slug]/tetapan/MedanWaktu.tsx — on both time inputs replace `type="time"` and `step={60}` with: `type="text" inputMode="numeric" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" maxLength={5} placeholder="08:00" autoComplete="off"` (24-hour HH:MM everywhere — WebKit's native time field draws seconds + AM/PM). Keep everything else.
2. apps/laman/src/app/[locale]/o/[slug]/tetapan/tetapan.module.css — `.inputMasa`: add `font-variant-numeric: tabular-nums; font-size: 16px; text-align: center;` (16px stops iOS zoom). Change the media query `@media (max-width: 359px)` to `@media (max-width: 599px)` and inside it make `.masaHari { grid-column: 2 / -1; }` (day name on row 1, the two time fields on their own full-width row under it, never wrapping "Hingga").
```

# P3-7 — Baiki semakan P3 (2): borang masuk — ralat per medan sebelum hantar

- Alat: kiro-cli `claude-haiku-4.5`, akaun pemilik · 08:49:44–08:50:45 UTC · kredit 0.77 (46.98 → 47.75, `/usage`).
- Punca: borang kosong dihantar ke pelayan dan memaparkan "E-mel atau kata laluan salah" (bukan ralat medan).
- Fail disentuh (Kiro): `apps/laman/src/lib/semakMasuk{,.test}.ts` (baharu), `masuk/BorangMasuk.tsx`, `masuk/masuk.module.css`,
  `mesej/{ms,en}.json` (`masuk.ralatEmelKosong|ralatEmelBentuk|ralatKataLaluanKosong|ralatUmum`).
- Tingkah: semakan klien dahulu → `aria-invalid` + `aria-describedby` per medan + fokus medan pertama, tiada `fetch`; 400/401 →
  "salah"; status lain / rangkaian → ralat umum.
- Pembaikan kecil pembina: nama fungsi `handarRalatMedan` → `teksRalatMedan`; `biome check --write` (format).
- Bukti: vitest `apps/laman` 13 lulus (4 baharu); tsc laman bersih; semak-i18n 0 masalah.

## Prompt

```text
Fix the sign-in form validation (P3 review). Do not run commands; only read/edit the files named. TypeScript strict, no `any`, no hard-coded UI text (all text from messages).

1. NEW apps/laman/src/lib/semakMasuk.ts — pure function `semakMasuk(emel: string, kataLaluan: string): { emel?: string; kataLaluan?: string }` returning message KEYS (relative to namespace "masuk"): trimmed emel empty → "ralatEmelKosong"; emel not matching /^[^\s@]+@[^\s@]+\.[^\s@]+$/ → "ralatEmelBentuk"; kataLaluan empty → "ralatKataLaluanKosong". Empty object = valid.
   NEW apps/laman/src/lib/semakMasuk.test.ts (vitest, like apps/laman/src/lib/sasaran.test.ts): both empty → two keys; "a@b" → ralatEmelBentuk; whitespace-only emel → ralatEmelKosong; valid pair → {}.
2. apps/laman/src/app/[locale]/masuk/BorangMasuk.tsx — on submit run semakMasuk first; if any key, set per-field error state, do NOT call fetch, and focus the first invalid input. Each input: `aria-invalid="true"` when its field has an error, `aria-describedby` pointing to its own error <p id="masuk-ralat-emel"/"masuk-ralat-kata-laluan" className={styles.ralatMedan}> rendered under the input with t(key). Clear a field's error when its value changes. After fetch: status 401 or 400 → form error t("ralat") (wrong e-mail or password); any other non-ok status or network failure → t("ralatUmum"). Keep the existing form-level role="alert" paragraph for these. Keep noValidate and `required`.
3. apps/laman/src/app/[locale]/masuk/masuk.module.css — add `.ralatMedan { font-family: var(--fon-badan); font-size: 14px; line-height: 1.5; color: var(--semak); margin: 0; }` and `.input[aria-invalid="true"] { border-color: var(--semak); }`.
4. apps/laman/mesej/ms.json and apps/laman/mesej/en.json, namespace "masuk" — add keys: ralatEmelKosong ("Masukkan e-mel anda." / "Enter your e-mail."), ralatEmelBentuk ("E-mel ini tidak lengkap — contoh: nama@sekolah.edu.my" / "This e-mail looks incomplete — e.g. name@school.edu.my"), ralatKataLaluanKosong ("Masukkan kata laluan." / "Enter your password."), ralatUmum ("Tidak dapat log masuk sekarang. Cuba lagi sebentar." / "Couldn't sign in right now. Please try again shortly.").
```

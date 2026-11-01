# P3-6 — Baiki semakan P3 (1): fon dimuat, baris waktu satu baris, audit kosong

- Alat: kiro-cli `claude-haiku-4.5`, akaun pemilik · 08:47:56–08:48:40 UTC · kredit 0.55 (46.43 → 46.98, `/usage`).
- Punca: penyemak P3 — fon Bricolage/Atkinson tidak pernah dimuat; masa WebKit `8:00:00 AM`; "Hingga" membalut di telefon;
  simpan tanpa perubahan mencatat audit kosong; `body` 72ch di tengah menjadikan desktop satu lajur sempit.
- Fail disentuh (Kiro): `apps/laman/src/app/[locale]/{layout.tsx,global.css}`, `packages/ui/tokens.css`,
  `o/[slug]/tetapan/{MedanWaktu.tsx,tetapan.module.css}`, `packages/teras/src/tetapan/{servis.ts,servis.audit.test.ts}`.
- Pembaikan kecil pembina: `biome format` layout.tsx.
- Bukti: ujian baharu "simpan sama dua kali → audit kekal 1" MERAH atas `servis.ts` lama (1 gagal / 7), hijau selepas; vitest
  `packages/teras/src/tetapan` 44 lulus; tsc + Biome bersih.

## Prompt

```text
Small fixes, P3 review. Do not run commands; do not read other files than those named; only edit these files. TypeScript strict, no `any`.

1. apps/laman/src/app/[locale]/layout.tsx — load the two fonts with next/font/google: `Bricolage_Grotesque({ subsets: ["latin"], weight: ["600","700","800"], variable: "--fon-tajuk-muat", display: "swap" })` and `Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400","700"], variable: "--fon-badan-muat", display: "swap" })`; put both `.variable` classNames on <html>.
   packages/ui/tokens.css — change the two font tokens to: `--fon-tajuk: var(--fon-tajuk-muat, "Bricolage Grotesque"), system-ui, sans-serif;` and `--fon-badan: var(--fon-badan-muat, "Atkinson Hyperlegible"), system-ui, sans-serif;` (keep comments).
2. apps/laman/src/app/[locale]/global.css — in `body` remove `max-width: 72ch;` and `margin-inline: auto;` and `padding` (pages do their own layout; prose width is set per component). Keep everything else.
3. apps/laman/src/app/[locale]/o/[slug]/tetapan/MedanWaktu.tsx — add `step={60}` to both time inputs (WebKit must show HH:MM without seconds). Remove the visible <label> elements for Dari/Hingga (keep aria-label on inputs) and render instead between the two inputs a small `<span className={styles.labelMasa} aria-hidden="true">{t("label.hinggaJam")}</span>` only (the "Dari" word is dropped visually). 
   apps/laman/src/app/[locale]/o/[slug]/tetapan/tetapan.module.css — replace the rules `.barisHari`, `.masaHari`, `.inputMasa` (width only) and the `@media (max-width: 359px)` block so each day is ONE row: `.barisHari { display:grid; grid-template-columns: 44px minmax(4.5rem, 7rem) minmax(0,1fr); align-items:center; gap: var(--ruang-1); padding: var(--ruang-1) 0; border-bottom:1px solid var(--garis); min-width:0 }`, `.masaHari { display:grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); align-items:center; gap: var(--ruang-1); min-width:0 }` (no grid-column), `.inputMasa { width:100%; min-width:0; ... keep other declarations }`, and the error span inside .masaHari gets `grid-column: 1 / -1`. Media block becomes `@media (max-width: 359px) { .barisHari { grid-template-columns: 44px minmax(0,1fr); } .masaHari { grid-column: 1 / -1; } }`.
4. packages/teras/src/tetapan/servis.ts — in simpanTetapan, after computing `kunciDiubah`: if it is empty, skip the upsert and the audit entirely and `return { ok: true, tetapan: baharu };` (nothing changed = no audit row).
   packages/teras/src/tetapan/servis.audit.test.ts — add one test in describe "simpanTetapan — simpan + audit": saving the same tetapanSah twice → senaraiAudit length stays 1.
```

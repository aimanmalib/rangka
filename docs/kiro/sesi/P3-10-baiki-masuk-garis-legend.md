# P3-10 — Baiki semakan P3 (5): skrin masuk berbar + togol, garis ukur SVG dikongsi, jurang legend

- Alat: kiro-cli `claude-haiku-4.5`, akaun pemilik · 11:54:16–11:55:05 UTC · kredit 0.60 (49.11 → 49.71, `/usage`).
- Punca (penyemak): `/masuk` kad generik di tengah tanpa bar/togol BM/EN; garis ukur `.kotak::before/::after` dilukis atas
  sempadan berjejari 12 px; ruang ~50 px antara legend fieldset tetapan dan medan pertama (padding 24 + margin-top 24).
- Fail disentuh (Kiro): baharu `[locale]/GarisUkur.tsx` + `[locale]/garisUkur.module.css` (dipindah dari `tetapan.module.css`,
  satu sumber untuk masuk + tetapan); `masuk/page.tsx` (BarRangka + GarisUkur "rangka · masuk" + tajuk + kad); `masuk.module.css`
  (rata kiri 960 px seperti tetapan, buang pseudo-elemen, tajuk Bricolage 800); `tetapan.module.css` (`.panel` padding atas 8 px,
  legend margin 0, `.barisBorang` margin-top 8 px).
- Pembaikan pembina: tiada.
- Bukti WebKit (iPhone 13, 320, 1440; DB benih sementara): `/ms/masuk` ada `header` + togol BM/EN, klik EN → `/en/masuk` "Sign in";
  `::before` kad = `none`; scrollWidth = clientWidth pada masuk + tetapan di ketiga-tiga lebar; jurang legend → label pertama
  Identiti 16 px, Masa 16 px; log masuk → `/ms`, tetapan dimuat; tiada ralat konsol. Tangkapan `~/portal/uploads/rangka-P3c-*.png`.
- Ujian: biome, tsc, vitest 16 fail / 135 ujian, semak-i18n 0 masalah.

## Prompt

```text
Small precise UI fix. Do NOT run any commands; only create/edit the files named below. Keep all other code unchanged.

1. CREATE apps/laman/src/app/[locale]/garisUkur.module.css — MOVE (cut) these rules verbatim out of apps/laman/src/app/[locale]/o/[slug]/tetapan/tetapan.module.css into it: `.garisUkur`, `@keyframes lukisGaris`, the `@media (prefers-reduced-motion: reduce)` block for `.garisUkur`, and `.garisanLabel` (with their section comment). Delete them from tetapan.module.css.

2. CREATE apps/laman/src/app/[locale]/GarisUkur.tsx — server component, default export `GarisUkur({ label }: { label: string })` returning a fragment with the exact same `<svg className={s.garisUkur} width="100%" height="12" aria-hidden="true" focusable="false">` + its three `<line>` elements now in o/[slug]/tetapan/page.tsx, followed by `<span className={s.garisanLabel}>{label}</span>`. `import s from "./garisUkur.module.css";`

3. EDIT apps/laman/src/app/[locale]/o/[slug]/tetapan/page.tsx — replace BOTH svg+span pairs with `<GarisUkur label="rangka · tetapan" />` (import from "../../../GarisUkur").

4. EDIT apps/laman/src/app/[locale]/masuk/page.tsx — return:
   <div>
     <BarRangka namaOrg="" logo="" />   (import BarRangka from "../o/[slug]/BarRangka")
     <main className={styles.halaman}>
       <GarisUkur label="rangka · masuk" />   (import from "../GarisUkur")
       <h1 id="tajuk-masuk" className={styles.tajuk}>{t("tajuk")}</h1>
       <section className={styles.kotak} aria-labelledby="tajuk-masuk"><BorangMasuk locale={locale} /></section>
     </main>
   </div>
   Update the file header comment (left-aligned layout, not centred).

5. EDIT apps/laman/src/app/[locale]/masuk/masuk.module.css:
   - `.halaman`: remove min-height/display/align-items/justify-content; set `padding: var(--ruang-3) var(--ruang-2) var(--ruang-8); max-width: 960px; margin: 0; box-sizing: border-box; background-color: var(--kapur);` plus `@media (min-width: 768px) { .halaman { padding: var(--ruang-6) var(--ruang-4) var(--ruang-8); } }`.
   - `.kotak`: keep width 100%, max-width 26rem, background, border, border-radius, padding; remove `position: relative`; add `margin-top: var(--ruang-4); box-sizing: border-box;`.
   - DELETE `.kotak::before`, `.kotak::after` and the dangling "Right tick" comment.
   - `.tajuk`: `font-family: var(--fon-tajuk); font-weight: 800; font-size: clamp(31px, 6vw, 49px); line-height: 1.05; letter-spacing: -0.02em; color: var(--papan); margin: 0; overflow-wrap: anywhere;`

6. EDIT apps/laman/src/app/[locale]/o/[slug]/tetapan/tetapan.module.css (empty gap under fieldset legends):
   - `.panel`: change `padding: var(--ruang-3);` to `padding: var(--ruang-1) var(--ruang-3) var(--ruang-3);`
   - `.panel legend`: add `margin: 0; line-height: 1.3;`
   - `.barisBorang`: change `margin-top: var(--ruang-3);` to `margin-top: var(--ruang-1);`
```

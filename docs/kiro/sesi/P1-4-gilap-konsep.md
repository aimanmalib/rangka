# P1-4 — gilap-konsep (selepas semakan tangkapan WebKit)

- Alat: `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write` (model `auto`, akaun pemilik)
- Mula: 2026-11-01T04:56:29Z · Tamat: 2026-11-01T05:01:32Z · Panggilan alat Kiro: 45
- Kredit (`/usage` sebelum/selepas): ≈ 8.0 (8.41 → 16.45)
- Fail disentuh: konsep/rangka.css, konsep/k1/index.html, konsep/k2/index.html, konsep/k3/index.html
- Dapatan semakan yang mencetuskan sesi (pembina, tangkapan `scripts/tangkap-konsep.py`): grid slot K1 5 lajur untuk 3 bilik;
  warna hex mentah dalam halaman; garis ukur 'rangka · navigasi' tidak menanda navigasi; lajur navigasi desktop tamat separuh;
  butang melekat K1 menindih grid di telefon. Selepas: 18/18 semakan limpahan LULUS (iPhone 13, 1440, 320 px; sebelum/selepas tatal).

## Prompt

```text
Task P1-4: polish the concept sketches after a WebKit screenshot review. Read docs/REKA.md first. Edit ONLY konsep/rangka.css, konsep/k1/index.html, konsep/k2/index.html, konsep/k3/index.html. Keep each file within its current size limits (rangka.css <= 350 lines, pages <= 450). Forbidden as before: glass/blur effects, gradients, all-caps, emoji.

Fix these review findings:
1. K1 slot grid is broken: konsep/k1 .slot-grid uses grid-template-columns "80px repeat(4, ...)" but there are only 3 rooms, so cells shift and time labels land inside room columns. Use exactly 1 time column + 3 room columns, and keep every row = time label + 3 cells. Keep horizontal scroll inside .slot-wrapper on phone.
2. No raw hex colours in page <style> blocks (review rule: colours only through tokens). Add tint tokens to :root in rangka.css (for example --kapur-2 for neutral cell background, --hijau-ok-tint, --semak-tint, --pensel-tint, --papan-tint) derived from the REKA.md palette, and replace every hard-coded hex/rgb colour in the three pages with those tokens. K3 inactive day buttons currently look like grey filled blocks — make inactive days outlined (--garis border on --kapur) and the active day --papan, same as K1 date strip.
3. Make the signature "rangka" marking actually mark the skeleton (this is the memorable element of the design): remove the horizontal "rangka · navigasi" measuring line that floats above the intro title on each page; instead, in rangka.css, add a vertical measuring line (.r-ukur vertical variant) running along the inner right edge of the desktop left nav column labelled "rangka · navigasi" (label rotated -90deg or placed at the top of the line, must be readable), and on phone a horizontal measuring line just above the fixed bottom nav (inside it, top edge) labelled "rangka · navigasi". Also mark the top bar with a thin --pensel line on its bottom edge and a small label "rangka · organisasi" at its right side before the BM/EN toggle on desktop only (hide label < 1024px so nothing overflows at 320px). Update the three pages' markup accordingly (same markup in each page).
4. Desktop left nav must fill the full page height: make the shell a grid (nav column 240px + content) where the nav is position: sticky; top: 0; height: 100vh (100dvh) so it never ends mid-page.
5. Phone: the sticky "Tempah 10:00–11:00" button in K1 overlaps the slot grid; make it a normal full-width button at the end of the Tempah panel on phone (sticky only is not needed in a sketch).
Do not change copy, data, or create other files.
```

## Ringkasan output Kiro (akhir sesi, verbatim)

> Done. Here's a summary of every fix applied:
> **Fix 1 — K1 slot grid** (`k1/index.html` line 40): changed to `grid-template-columns: 80px repeat(3, minmax(96px, 1fr))` — exactly 1 time column + 3 room columns. Header row and all data rows now have exactly 4 cells each.
> **Fix 2 — Tint tokens** (`rangka.css`): added `--putih`, `--kapur-2`, `--hijau-ok-tint`, `--semak-tint`, `--pensel-tint`, `--biru-tint`, `--biru-teks`, `--amber-teks`. All raw hex/rgb in all three `<style>` blocks replaced with these tokens. K3 inactive day buttons now explicitly `background: var(--kapur)` with `border: 1px solid var(--garis)` — outlined on kapur, not filled grey.
> **Fix 3 — Measuring lines**: removed the floating horizontal `rangka · navigasi` line from the top of `<main>` on all three pages. Navigation is now marked by:
> - **Phone**: `r-nav::before` (1px `--pensel` line along top edge of bottom nav) + `.r-nav__ukur-label` span (pill label centred on that line)
> - **Desktop**: `r-nav` right `border-right: 1px solid var(--pensel)` (vertical line) + `r-nav::after` pseudo-element (rotated pill label near top of the right edge)
> - **Top bar**: `border-bottom: 1px solid var(--pensel)` + `.r-atas__ukur-label` span with "rangka · organisasi" (display: none on phone, shown on desktop ≥1024px)
> **Fix 4 — Desktop nav full height**: replaced `position: fixed` with a CSS grid shell on `body` (`grid-template-areas: "nav topbar" "nav main"`). The nav column is `position: sticky; top: 0; height: 100dvh` so it fills the full viewport and never ends mid-page.
> **Fix 5 — Sticky confirm button** (K1): removed `.sticky-tempah` div and `position: sticky` altogether. The "Tempah 10:00–11:00" button is now a plain full-width `r-btn--utama` at the bottom of the Tempah panel.

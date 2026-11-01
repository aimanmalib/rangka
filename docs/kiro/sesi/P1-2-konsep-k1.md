# P1-2 — konsep-k1

- Alat: `kiro-cli 2.37.0 chat --no-interactive --trust-workspace --trust-tools=fs_read,fs_write` (model `auto`, akaun pemilik, pelan KIRO FREE)
- Mula: 2026-11-01T03:11:26Z · Tamat: 2026-11-01T03:13:49Z · Panggilan alat Kiro: 30
- Kredit (anggaran dari `/usage` sebelum/selepas): ≈ 2.5 (0.92 → ~3.4)
- Fail disentuh: konsep/rangka.css, konsep/k1/index.html

## Prompt

```text
Task P1-2: build the static concept sketch K1 for Rangka. Read docs/REKA.md (design brief, tokens, bans) and .kiro/steering/*.md first. Follow REKA.md exactly.

Create exactly two files (plain HTML + CSS, no JavaScript framework, no build step, no images except inline SVG):

A) konsep/rangka.css (max 350 lines) — SHARED by all three concepts (k1, k2, k3), so put only skeleton parts here:
- @import Google Fonts "Bricolage Grotesque" (600;700;800) and "Atkinson Hyperlegible" (400;700).
- :root custom properties for every token in REKA.md (--kapur, --papan, --dakwat, --pensel, --semak, --garis, --lembut, --hijau-ok), type scale, 8px spacing scale, radii (6px controls, 12px panels, 0 shell bars), the single floating shadow.
- Shell layout: phone first. Top bar (.r-atas: org logo mark as inline SVG slot, organisation name, BM/EN segmented toggle), main content (.r-isi), bottom nav (.r-nav, 4 items, fixed to bottom, 64px, safe-area padding, icons are inline SVG 1.75px stroke). At >= 1024px the nav becomes a left column 240px wide (dark --papan surface, full height) and the top bar sits only above the content; content max-width 960px, left aligned.
- The signature "measuring line" component (.r-ukur): a thin 1px --pensel line with small perpendicular end ticks and a small lowercase label (13px, Atkinson, --dakwat on a --pensel pill or --pensel text on dark), used to annotate which part is skeleton ("rangka · navigasi", "rangka · tetapan organisasi") and which part is the app ("aplikasi A · Tempah"). Provide horizontal and vertical variants. Draw-in once on load via stroke-dashoffset or scaleX transform (600ms), disabled under prefers-reduced-motion.
- Buttons (.r-btn primary on --papan with --kapur text, secondary outlined --garis), focus-visible ring: 2px solid --pensel with 2px offset (single ring). Touch targets >= 44px. Panels (.r-panel) use a 1px --garis border, 12px radius, NO shadow.
- Global: box-sizing border-box, html { overflow-x: clip }, body background --kapur, color --dakwat, 16px/1.5 Atkinson, headings Bricolage. Tabular numbers helper class.
- FORBIDDEN: backdrop-filter, filter blur, gradients, all-caps text-transform, cream backgrounds, emoji.

B) konsep/k1/index.html (max 450 lines; page-specific CSS in a <style> block, max 150 lines of it), lang="ms", links ../rangka.css. Fictional organisation "SK Taman Seri Cempaka". Malay copy (the BM/EN toggle is visual only, BM selected). The page shows the Rangka shell wrapping TWO app screens, so a judge sees one skeleton carrying two different apps:
  1. A short intro block: title "Konsep K1: Tempah + Hadir", one sentence in plain Malay explaining that the yellow measuring lines mark the shared skeleton and each app.
  2. App A "Tempah" (facility booking) panel annotated "aplikasi A · Tempah": date strip (7 days, today selected), a slot grid of 3 rooms (Bilik Mesyuarat, Makmal Komputer 2, Dewan Terbuka) x times 08:00–12:00 hourly; booked slots show the booker ("Cikgu Farah", "Kelab Robotik"), one conflict cell in --semak with text "Bertindih dengan Kelab Robotik", the user's selected slot highlighted with --pensel border; a sticky primary button "Tempah 10:00–11:00". On phone the grid scrolls horizontally INSIDE its own container (overflow-x:auto) and the page itself never overflows at 320px.
  3. App B "Hadir" (QR attendance) panel annotated "aplikasi B · Hadir": session title "Perhimpunan Pagi · 5 Bestari", a large rotating code display (6 digits "482 913" in Bricolage 49px) with an inline-SVG QR-like square pattern and a countdown "Kod bertukar dalam 0:24" shown as a thin progress bar, live count "27 / 31 hadir" with a 4-person list (Aina, Daniel, Mei Ling, Ravi — fictional) showing hadir / lewat / belum states (colour + text, not colour alone), button "Eksport CSV" secondary.
  4. A small "Tetapan organisasi" panel annotated "rangka · tetapan organisasi" showing that name, logo, colour, time zone (Asia/Kuala_Lumpur) and opening hours (07:00–17:30) come from settings, with an "Ubah tetapan" button.
  Phone (< 1024px): single column, panels stacked, bottom nav items: Utama, Tempah, Hadir, Tetapan. Desktop (>= 1024px): left nav column; the Tempah and Hadir panels side by side (grid with min-width:0 on children), settings panel below.
  Measuring-line annotations must stay inside the viewport at 320px (put labels inside panel padding, never negative offsets past the edge).

Accessibility: semantic landmarks (header, nav, main), aria-label on icon-only buttons, aria-current on the active nav item, contrast >= 4.5:1. Do not create or modify any other file.
```

## Ringkasan output Kiro (akhir sesi, verbatim)

> Both files are done. Here's what was built:
> ---
> **`konsep/rangka.css`** — 274 lines (limit: 350)
> - Google Fonts import: Bricolage Grotesque 600/700/800 + Atkinson Hyperlegible 400/700
> - All 8 REKA.md colour tokens as `:root` custom properties, full type scale (13→49px ×1.25), 8px spacing scale, radii (6/12/0), the single floating shadow
> - Shell layout: `.r-atas` (top bar, fixed), `.r-isi` (content, padded under bar + nav), `.r-nav` (bottom, fixed, safe-area) — phone first; at ≥1024px the nav becomes a 240px left column
> - `.r-ukur` measuring-line component: SVG line with end ticks, pill label centred, `scaleX` draw-in animation (600ms, `prefers-reduced-motion` respected)
> - `.r-btn--utama` (--papan bg, --kapur text) and `.r-btn--kedua` (outlined), `.r-panel` (1px --garis border, 12px radius, no shadow)
> - All focus rings: `2px solid --pensel, offset 2px`, touch targets ≥44px
> **`konsep/k1/index.html`** — 317 lines (limit: 450), page `<style>` block ~65 lines (limit: 150)
> - `lang="ms"`, `<link rel="../rangka.css">`, fictional org "SK Taman Seri Cempaka"
> - Semantic landmarks: `<header>`, `<nav>`, `<main>`, `<section>` with `aria-labelledby`
> - BM/EN toggle (BM active with `aria-pressed`), nav items with `aria-current="page"`, icon-only SVGs with `aria-hidden`
> - 4 measuring-line annotations: `rangka · navigasi`, `aplikasi A · Tempah`, `aplikasi B · Hadir`, `rangka · tetapan organisasi`
> - **Tempah panel**: 7-day date strip (today highlighted), slot grid 3 rooms × 4 times — booked (--hijau-ok), conflict (--semak with "Bertindih" text), selected (--pensel border), sticky "Tempah 10:00–11:00" button; grid scrolls horizontally inside `.slot-wrapper` (overflow-x:auto), page never overflows at 320px
> - **Hadir panel**: inline-SVG QR pattern on --papan, "482 913" at 49px Bricolage, countdown + thin --pensel progress bar, "27/31 hadir" count, 4-person list (Aina/Daniel/Mei Ling/Ravi) with coloured + text-labelled states (hadir/lewat/belum), "Eksport CSV" button
> - **Settings panel**: name, logo, colour (with swatch), timezone, hours — all framed as "dari tetapan", "Ubah tetapan" secondary button
> - Desktop ≥1024px: left nav column, Tempah + Hadir side-by-side via CSS grid (`min-width:0` on children), settings below

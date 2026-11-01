# P3-4 — Skrin tetapan pentadbir (tugasan 6 spec rangka-teras)

- Alat: kiro-cli `auto`, akaun pemilik · 07:13:50–07:17:46 UTC · kredit 6.65 (38.41 → 45.06); sesi tamat `throttled` selepas semua fail ditulis.
- Fail disentuh (Kiro): apps/laman/konfig.json (`audit.had`), src/app/[locale]/o/[slug]/tetapan/{page.tsx,tindakan.ts,BorangTetapan.tsx,
  MedanWaktu.tsx,SenaraiAudit.tsx,jenis.ts,tetapan.module.css}, mesej/{ms,en}.json (`tetapan.*`).
- Laluan: `/[locale]/o/<slug>/tetapan` — belum masuk → `/masuk?ke=…`; slug tiada → 404; bukan pentadbir → panel `ralat.tiadaAkses`;
  warna organisasi menindih `--papan` pada skrin.

## Pembaikan kecil pembina (Claude)
- `HariMinggu` dieksport (jenis) dari `@rangka/teras`; `BarisAudit.id` = `number`.
- Ralat hidrasi WebKit: senarai `Intl.supportedValuesOf("timeZone")` Safari ≠ Node (`Africa/Asmara` vs `Asmera`) → senarai zon dikira
  di pelayan dan dihantar sebagai prop; zon tersimpan di atas (bukan `Asia/Kuala_Lumpur` tertanam).
- **Halaman masuk (tugasan 5):** penghala next-intl menambah awalan bahasa kepada `?ke=/ms/...` → guna penghala `next/navigation`;
  `?ke=//hos-lain` = ubah hala terbuka → `src/lib/sasaran.ts` `sasaranSelamat()` + ujian (merah atas semakan lama `startsWith("/")`);
  projek vitest `laman` ditambah dalam `vitest.config.ts`.
- Tiga `role="group"` dalam panel fieldset: `biome-ignore` sempit dengan sebab (fieldset bersarang mewarisi bingkai panel).

## Bukti (pelayan dev sebenar + Playwright WebKit)
- iPhone 13: log masuk melalui borang → skrin tetapan; ubah nama → `role=status` "Tetapan berjaya disimpan."; nama kosong →
  1 medan `aria-invalid`; muat semula = nilai tersimpan; log audit memaparkan entri.
- `scrollWidth` = `clientWidth`: iPhone 13 390/390, 320/320, desktop 1440/1440. Tiada ralat konsol / hidrasi selepas pembaikan.
- Tangkapan: `~/portal/uploads/rangka-P3-masuk-telefon.png`, `rangka-P3-tetapan-{telefon,320,desktop}.png`.
- Nota polish (P4/P8): baris waktu operasi pada telefon membalut "Hingga" ke baris kedua; simpan tanpa perubahan masih mencatat audit kosong.

## Prompt

```text
Implement task 6 of .kiro/specs/rangka-teras/tasks.md (requirement R5 admin settings screen; R6 audit read-only; R2 bilingual; R7 phone-first). Do not run commands; only write the files listed. TypeScript strict, no `any`, files < 200 lines (split components). Read docs/REKA.md (direction "rangka yang kelihatan", tokens, a11y rules) and packages/ui/tokens.css first; reuse the look of apps/laman/src/app/[locale]/masuk/masuk.module.css.

Server API (import from "@rangka/teras/pelayan"): pengawalPeranan(db, {penggunaId, slug, dibenarkan}) → {jenis:"ok",organisasi,peranan} | {jenis:"tiada-org"} | {jenis:"belum-masuk"} | {jenis:"tiada-akses",kunci}; bacaTetapan(db, orgId); simpanTetapan(db, {organisasiId, aktorId, data}) → {ok:true,tetapan} | {ok:false, ralat:{medan,kunci}[]} (throws RalatAkses); senaraiAudit(db, orgId, had) rows {id, tindakan, sasaran, butiran, pada, aktor_id}. Browser-safe from "@rangka/teras": hariMinggu, type Tetapan. apps/laman/src/lib/pelayan.ts: dapatDb(), sesiSemasa() (user | null).

1. apps/laman/konfig.json — app config the owner may edit: { "audit": { "had": 10 } }. Read it with a JSON import.
2. apps/laman/src/app/[locale]/o/[slug]/tetapan/page.tsx — server component. Gets session + pengawalPeranan with ["pentadbir"]: belum-masuk → redirect to `/${locale}/masuk?ke=` + encoded current path; tiada-org → notFound(); tiada-akses → render a calm refusal panel with t(kunci) from the merged messages (the key "ralat.tiadaAkses" lives in packages/teras/mesej, already merged) and a link back home. ok → render heading (organisation name), the form (client) with current settings, and the audit list. The page wrapper sets `style={{ "--papan": tetapan.warna }}` (typed as React.CSSProperties with a CSS-variable cast) so the organisation colour themes the screen.
3. apps/laman/src/app/[locale]/o/[slug]/tetapan/tindakan.ts — "use server" action `simpanTetapanTindakan(slug, locale, data)`: re-checks session + role, calls simpanTetapan, catches RalatAkses → {ok:false, ralat:[{medan:"umum",kunci:"ralat.tiadaAkses"}]}; on ok revalidatePath the page; returns a serialisable result.
4. BorangTetapan.tsx ("use client", same folder) + small child components as needed (e.g. MedanWaktu.tsx for opening hours) — sections with fieldset/legend: Identiti (nama, logo URL/path, warna: native color input paired with a hex text input kept in sync), Masa (zonMasa select from Intl.supportedValuesOf("timeZone"), opening hours: one row per day in hariMinggu with a "buka" checkbox and two time inputs, disabled when closed), Teks utama (tajuk + subtajuk, each with BM and EN inputs side by side on desktop, stacked on phone). Submit button (sticky at the bottom on phone is fine but no backdrop-filter, solid --kapur background with a 1px --garis top border). useTransition for pending state; after save show a success status (role="status", --hijau-ok) or map ralat to the matching fields (aria-invalid + aria-describedby, message text = t(kunci) via useTranslations() root; medan "waktuOperasi.isn" etc. maps to that day row; unknown medan shows at the top in role="alert").
5. SenaraiAudit.tsx (server component, same folder) — read-only list (ol) of recent entries: action label from messages (tetapan.audit.tindakan.<tindakan with dots replaced by "_">, fallback to raw tindakan), changed keys from butiran when it is an array, time formatted with Intl.DateTimeFormat(locale, {dateStyle:"medium", timeStyle:"short", timeZone: tetapan.zonMasa}). Empty state text from messages.
6. tetapan.module.css (same folder) — token variables only; signature measuring line (1px --pensel with tick ends via ::before/::after, small lowercase label "rangka · tetapan") above the page heading; fieldsets as panels with 1px --garis border and --jejari-panel radius; inputs min-height 44px, width 100%, min-width 0; focus ring 2px --pensel offset 2px; day rows as a grid that collapses to one column under 360px; no horizontal overflow at 320px; no filter/backdrop-filter/blur shadows.
7. apps/laman/mesej/ms.json + en.json — add "tetapan": { tajuk, label: { nama, logo, logoBantuan, warna, zonMasa, waktu, buka, dariJam, hinggaJam, tajuk, subtajuk, ms, en }, bahagian: { identiti, masa, teks }, hari: { isn, sel, rab, kha, jum, sab, aha }, simpan, menyimpan, berjaya, audit: { tajuk, kosong, tindakan: { tetapan_simpan } }, kembali } in natural Malay / English. Keep existing keys.
Do not touch any other file.
```

## Pembaikan pagar (pembina, selepas komit tugasan 6)
- `pagar semak` GAGAL: blok `.label`/`.input` berulang dalam `masuk.module.css` + `tetapan.module.css` → `apps/laman/src/app/[locale]/borang.module.css`
  dikongsi melalui `composes` (pindah ke `packages/ui` dalam P4). Putih tertanam (`#fff`/`#FFFFFF`, 7 tempat) → token baharu `--kertas`
  (`packages/ui/tokens.css`, senarai token, jadual REKA.md). Diuji semula WebKit: gaya input kekal, simpan berjaya, tiada limpahan.
- Nota polish P4: garis ukur kad masuk hanya menunjukkan tanda hujung kiri.

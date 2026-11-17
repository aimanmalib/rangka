# P4b-2 — Basic shared components, PWA manifest and icons

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep` (model `auto`), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set so hook output is kept
- **Start / end (UTC):** 2026-11-17T06:37:23Z → 2026-11-17T06:46:11Z
- **Credits:** **12.99** (`/usage` kiroween-26: 26.35 → 39.34 of 4000, read before and after this one session).
- **Kiro features used:** custom agent `rangka` (prompt, steering + REKA resources), agent hooks (`postToolUse` on `fs_write`, `stop`), file tools.
- **Files written by Kiro:** `packages/ui/src/komponen/{Butang,Medan,Input,Pilih,Jadual,KalendarBulan,KeadaanKosong,KeadaanRalat,Memuat}.tsx`,
  `packages/ui/src/komponen/{atributMedan,kalendar,index}.ts`, seven CSS modules and eight test files in `packages/ui/src/komponen/`,
  `packages/ui/package.json` (`./komponen` export), `packages/ui/src/index.ts` (`warnaSah`, `gayaTema`), `apps/laman/konfig.json` (`pwa`),
  `apps/laman/src/lib/konfigLaman{,.test}.ts`, `apps/laman/src/app/manifest.ts`, `apps/laman/src/app/[locale]/layout.tsx` (manifest, icons,
  `appleWebApp`, `viewport.themeColor`), `apps/laman/src/app/[locale]/o/[slug]/{page.tsx,papan.module.css,loading.tsx}`, `apps/laman/src/proxy.ts`
  (comment only), `apps/laman/mesej/{ms,en}.json` (`umum.memuat`), `apps/laman/public/ikon/rangka{,-maskable}.svg`, `scripts/ikon-pwa.mjs`.

No service worker was added: the app can be installed from the manifest but does not work offline.

## Hooks — what they printed (quoted from `KAIT_LOG`)
61 hook lines: 60 `postToolUse` and 1 `stop`.
- 38 writes under `packages/ui/src/` ran `vitest packages/ui`: 25 `OK` and 13 `problems`. Every failure was the same test, which Kiro had written itself:
  `FAIL |@rangka/ui| src/komponen/Jadual.test.tsx > Jadual > puts the right-alignment class only on nombor columns — AssertionError: expected [ '<thead>', '<th scope="col">', …(8) ] to have a length of 9 but got 10`.
  Kiro did not see these lines and finished with the test still red. CLI V2 does not pass `postToolUse` output back to the model (D12).
  The test was fixed in P4b-3.
- Message files: `selepas-tulis apps/laman/mesej/ms.json [kait] i18n: OK` (both files).
- `stop` (06:48:19Z): `i18n: OK` / `typecheck: OK`.

## Kiro's own report (kept, shortened; Kiro answered in Malay this time)
- Calendar touch targets: at 320 px the seven columns are about 41 px wide (44 px tall). They reach 44 px from about 340 px.
  Kiro chose no overflow over the full 44 px width. The orchestrator accepts this for 320 px only (D13).
- `aria-current="date"` sits on the `<td>`, because `KomponenPautan` only allows `aria-current="page"`.
- `apple-touch-icon.png` is rendered from the full-bleed maskable SVG, because iOS paints transparent areas black.
- `Jadual` adds `data-nombor="ya"` next to the alignment class, so tests do not depend on CSS-module class names.

## Edited by Claude Code (orchestrator)
`biome check --write` on `packages/ui` and `scripts/ikon-pwa.mjs` (format and import order only).
Running `node scripts/ikon-pwa.mjs` then failed with `Input buffer has corrupt header: glib: XML parse error … Double hyphen within comment`.
Kiro's SVG comments contained `--papan`, so the files were not valid XML. This was fixed in P4b-4.

## Prompt

```text
Task P4b-2 (Rangka): basic shared UI components in packages/ui, used by the coming apps (Tempah = resource × time bookings, Hadir = attendance), plus a PWA manifest and icons for apps/laman. Do not run commands yourself; the agent hooks run the checks. Do not change dependencies (react/react-dom are already peer + dev deps of packages/ui; tests render with `renderToStaticMarkup` from react-dom/server in the node environment — no jsdom).

Rules as always: packages/ui components contain NO user-facing text and NO next / next-intl imports — every visible string and aria-label is a prop; links use the existing `KomponenPautan` type from packages/ui/src/kerangka/jenis.ts; colours/spacing/radius/shadow only via tokens in packages/ui/tokens.css (add a token there if one is really missing, and add it to `namaToken` in packages/ui/src/index.ts so the existing token test keeps them in sync); docs/REKA.md: Atkinson Hyperlegible body 16 px, Bricolage Grotesque headings, inputs/buttons radius --jejari-kecil, panels --jejari-panel with a 1 px --garis border and no shadow, focus ring = 2 px --pensel outline with 2 px offset (one layer, never a second ring/box-shadow), touch targets >= 44 px, numbers right-aligned with tabular-nums, --semak red only for errors/conflicts, no backdrop-filter, no filter: blur, no ALL CAPS, no emoji, no gradients; motion only with `@media (prefers-reduced-motion: no-preference)`; nothing may overflow horizontally at 320 px (wide content scrolls inside its own container); files < 300 lines.

1. New folder packages/ui/src/komponen/ (CSS modules next to the components) + packages/ui/src/komponen/index.ts, exported as "./komponen" in packages/ui/package.json "exports" (that one edit is allowed):
   - Butang.tsx — `<button>`; props `jenis?: "utama" | "kedua" | "bahaya"` (utama = --papan fill with --kapur text; kedua = --kertas with --garis border; bahaya = --semak outline), `sedang?: boolean` (disabled + aria-busy, keeps its width), `labelSedang?: string`, plus normal button props (type defaults to "button").
   - Medan.tsx — label + control + hint + error for forms: props `id`, `label`, `petunjuk?`, `ralat?`, `wajib?` (shows the required marker passed as `tandaWajib?: string`, no hard-coded asterisk text), `children: (atribut) => ReactNode` where `atribut` comes from a pure exported function `atributMedan(id, { petunjuk, ralat, wajib })` → `{ id, "aria-describedby"?: string (hint id then error id, only the ones present), "aria-invalid"?: true, required?: true }`. Error text in a `<p>` with id `${id}-ralat`, --semak colour, sitting under the control on its own full-width line (it must wrap, never sit beside the input at 320 px). Also export styled `Input.tsx` (text/time/date/number input, 44 px min height, full width, max-width 100%) and `Pilih.tsx` (<select> with the same look).
   - Jadual.tsx — data table: props `kapsyen` (visible caption), `lajur: { kunci: string; label: string; nombor?: boolean }[]`, `baris: { kunci: string; sel: Record<string, ReactNode> }[]`, `kosong: ReactNode` (rendered instead of the table when baris is empty), `labelSkrol` (aria-label of the scroll region). The table sits inside a `<div role="region" tabIndex={0}>` with `overflow-x: auto` so a wide table scrolls inside itself at 320 px; header row with a 1 px --garis bottom border, rows separated by --garis lines, no zebra stripes; `nombor` columns right-aligned + tabular-nums.
   - kalendar.ts — pure functions: `gridBulan(tahun: number, bulan: number /* 1-12 */, hariMula: 0|1 /* 0 = Sunday, 1 = Monday */)` → `{ tarikh: string /* YYYY-MM-DD */; dalamBulan: boolean }[][]` (always whole weeks of 7, 4–6 rows, leading/trailing days from the neighbour months, no Date-timezone drift: do the date arithmetic in UTC); `namaHari(locale: string, hariMula: 0|1, gaya: "short"|"narrow")` → 7 weekday names from Intl.DateTimeFormat (never a hard-coded list); `tajukBulan(locale, tahun, bulan)` from Intl.
   - KalendarBulan.tsx — month grid for picking a day: props `locale`, `tahun`, `bulan`, `hariMula`, `pilihan?: string` (YYYY-MM-DD), `hariIni?: string`, `hrefUntuk?: (tarikh: string) => string`, `Pautan?`, `labelPilihan?`, `labelHariIni?` (screen-reader suffixes). Render a `<table>` with a caption = tajukBulan, `<th scope="col">` with `abbr` = short name and visible narrow name; each day cell is a 44 × 44 px target (a Pautan link when hrefUntuk is given, otherwise plain text), days outside the month in --lembut, today with a 1 px --dakwat ring, the picked day filled --papan with --kapur text and `aria-current="date"`. Seven equal columns that fit 320 px (minus page padding) without overflow.
   - KeadaanKosong.tsx — calm empty state: props `tajuk`, `teks?`, `tindakan?: ReactNode`, `ikon?: NamaIkon` (from packages/ui kerangka). Dashed 1 px --garis border panel, left-aligned.
   - KeadaanRalat.tsx — error state: `role="alert"`, props `tajuk`, `teks?`, `tindakan?`; 4 px --semak left border on a --kertas panel.
   - Memuat.tsx — loading placeholder: props `label` (visually hidden text inside an element with `role="status"` and `aria-live="polite"`), `baris?: number` (default 3) grey bars in --garis; gentle opacity pulse only under prefers-reduced-motion: no-preference (opacity animation only — no filter, no blur, no transform on large areas).
   Add a visually-hidden utility class where needed in a local module (do not rely on a global class).

2. Unit tests next to them (packages/ui/src/komponen/*.test.ts / *.test.tsx): atributMedan combinations (none / hint / error / both order / wajib); Medan renders the error paragraph with the right id only when ralat is given; Butang sedang → disabled + aria-busy and shows labelSedang; Jadual renders `kosong` and no <table> for empty rows, a <th> per column, and right-alignment class only on nombor columns; gridBulan: every row has 7 days, first row contains day 1 of the month, last row contains the last day, rows are 4–6, hariMula 1 puts a Monday first and 0 a Sunday first (check with fixed months: Feb 2026 starts on a Sunday; Nov 2026 starts on a Sunday; Feb 2027 starts on a Monday), leap February 2028 has 29 days; namaHari returns 7 distinct names for "ms" and "en"; KalendarBulan marks aria-current="date" only on `pilihan`; KeadaanRalat has role="alert"; Memuat has role="status" and the label text.

3. Use them in apps/laman so they are proven in a real page (no visual regressions elsewhere):
   - o/[slug]/page.tsx: the "Apps" panel empty text becomes `<KeadaanKosong tajuk={t("papan.aplikasiKosong")} ikon="rumah" />` (remove the now-unused `.kosong` rule if nothing else uses it).
   - new apps/laman/src/app/[locale]/o/[slug]/loading.tsx rendering `<Memuat label={t("umum.memuat")} />` inside the content column (add message key `umum.memuat` to BOTH apps/laman/mesej/ms.json "Memuatkan…" and en.json "Loading…" — check whether an `umum` namespace exists first and reuse it).

4. PWA for apps/laman (no service worker at all):
   - apps/laman/konfig.json gains "pwa": { "nama": "Rangka", "namaPendek": "Rangka", "keterangan": { "ms": "Rangka SaaS dwibahasa untuk sekolah dan perniagaan kecil.", "en": "A bilingual SaaS skeleton for schools and small businesses." }, "warnaTema": "#1F3A33", "warnaLatar": "#F3F5F2" }; src/lib/konfigLaman.ts validates it (non-empty strings, both locales present in keterangan, colours pass `warnaSah` from @rangka/ui — import it from a JSX-free module, e.g. export warnaSah/gayaTema also from packages/ui/src/index.ts, because next.config.ts imports konfigLaman.ts) with tests in konfigLaman.test.ts asserting the validation behaviour (bad colour rejected, missing locale rejected), not the current values.
   - apps/laman/src/app/manifest.ts (Next metadata route, returns MetadataRoute.Manifest): name/short_name/description (description in the default locale from the existing routing config), start_url "/", display "standalone", theme_color/background_color from konfig, icons: /ikon/ikon-192.png (192, any), /ikon/ikon-512.png (512, any), /ikon/ikon-maskable-512.png (512, maskable).
   - The icon source: apps/laman/public/ikon/rangka.svg — an original mark that fits the "visible skeleton" idea of docs/REKA.md: a --papan (#1F3A33) square field with a simple frame/ruler drawn in --pensel (#F2B705) line work (a measuring line with end ticks and an open skeleton frame), no text, no letters, readable at 32 px; plus apps/laman/public/ikon/rangka-maskable.svg with the same mark inside the central 80 % safe zone on a full-bleed --papan background.
   - scripts/ikon-pwa.mjs — renders those SVGs to apps/laman/public/ikon/ikon-192.png, ikon-512.png, ikon-maskable-512.png and apple-touch-icon.png (180) with sharp. sharp is not a direct dependency: resolve it through next's own dependency with `createRequire(createRequire(import.meta.url).resolve("next/package.json", { paths: ["apps/laman"] }))("sharp")`. The orchestrator will run the script; you only write it.
   - [locale]/layout.tsx: metadata `manifest: "/manifest.webmanifest"`, `icons: { icon: "/ikon/rangka.svg", apple: "/ikon/apple-touch-icon.png" }`, `appleWebApp: { capable: true, title: konfig pwa.namaPendek, statusBarStyle: "default" }`, and an exported `viewport` with `themeColor` from konfig (merge with whatever metadata/viewport already exists; do not drop existing fields).
   - Check apps/laman/src/proxy.ts: its matcher already skips paths containing a dot, so /manifest.webmanifest and /ikon/*.png must not be redirected to a locale — confirm by reading it, and leave a one-line comment there saying so.

At the end, list every file you created, changed and deleted, and every message key you added.
```

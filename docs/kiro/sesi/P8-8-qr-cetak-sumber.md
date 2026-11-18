# P8-8 — Tempah task 23: printable QR per sumber (in-process QR, A4 print page, sign-in keeps the sumber)

- **Tool:** `kiro-cli 2.37.0 chat --no-interactive --agent rangka --trust-workspace --trust-tools=fs_read,fs_write,glob,grep,@rangka` (model `auto`, agent engine V2), owner's Kiro account (bonus credits `kiroween-26`), `KAIT_LOG` set
- **Start / end (UTC):** 2026-11-18T12:25:57Z → 2026-11-18T12:52:18Z (rc 0), one run in the background.
- **Kiro session:** `~/.kiro/sessions/cli/999766c5-337b-42e3-9a2c-b30bdf0bf537` (`scripts/kiro-sesi.sh "Task P8-8"` before `/usage`)
- **Credits:** **13.56** (`/usage` kiroween-26: 402.47 → 416.03 of 4000)
- **Kiro features used:** spec-driven task (task 23 ticked by Kiro; R14, correctness property P16 from `design.md`), custom agent
  `rangka`, agent hooks (35 `postToolUse` runs: vitest / i18n after each write, then the `stop` hook `i18n: OK`), allow-listed shell.
- **What the hooks caught:** every hook failure in this session is `Test timed out in 5000ms` (74 lines, 0 assertion errors) in
  older DB property and service files while the shared host was loaded. Kiro's own first `qr.test.ts` run also hit the 5 s limit
  (the `jsqr` decode); Kiro gave the decode `describe` a 60 s budget. Run alone afterwards, every file passes (below).
- **Files written by Kiro:**
  - `apps/tempah/src/domain/qr.ts` — `urlQrSumber(urlAsas, slug, id)` → `<origin>/o/<slug>?sumber=<id>` (no locale prefix, one
    query key, encoded segments, throws on a non-http(s) origin); `matriksQr` (uqr `encode` with ecc + quiet zone from config);
    `svgQr` → one SVG, white background rect, one `<path>` of dark modules in `currentColor`, `crispEdges`, `role="img"` with an
    escaped label. Tests: `qr.property.test.ts` (P16, 200 runs, ids with characters that need encoding) and `qr.test.ts` (worked
    examples; `jsqr` decodes the matrix back to the URL for a real slug/uuid, for the longest URL — 40-character slug + uuid —
    and at all four ecc levels).
  - `apps/tempah/src/app/[locale]/o/[slug]/sumber/[id]/cetak/page.tsx` + `cetak.module.css` — pentadbir only
    (`PanelTiadaAkses` before any query); unknown / other-org id → 404; inactive → `PanelTidakTersedia`; A4 portrait sheet with
    the organisation name, BM then EN sumber name, the QR (7 cm on paper, ≥ 160 px and ≤ 18 rem on screen), the BM + EN
    instruction (read from both message files), and the URL in small text. `@page` + `@media print` hide the toolbar.
  - `apps/tempah/src/komponen/ButangCetak.tsx` (`window.print()`), `apps/tempah/src/kerangka/PanelTidakTersedia.tsx` (shared by the
    print page and the day view).
  - `o/[slug]/page.tsx` — `?sumber=<id>` of an INACTIVE sumber of this organisation shows the "not available" panel; unknown id
    keeps the old behaviour.
  - `src/proxy.ts` — overwrites `x-rangka-laluan` with pathname + search on a new `NextRequest` before next-intl runs;
    `o/[slug]/layout.tsx` passes it to `pautanMasuk`, which keeps it only for `/<locale>/o/<slug>` (or `/…`, `?…` after it) and
    refuses other slugs, other locales, `//host`, absolute URLs, backslashes, `..` and control characters. Tests in
    `keputusanLayout.test.ts`.
  - `src/lib/pelayan.ts` `urlAsasAplikasi()` (`BETTER_AUTH_URL ?? tetapanAuth.urlAsasLalai`); `konfig.json` `tetapan.qr`
    `{ ecc: "M", zonSenyap: 4 }` + `muatTetapanQr` (+ tests); `BarisSumber.tsx` "Cetak QR" link (active sumber, `prefetch={false}`,
    accessible name with the row's BM name, which is the name the row shows) + `sumberTetapan.module.css`.
  - `packages/ui/src/kerangka/{bar,nav,kerangka}.module.css` — `@media print { display: none }` for the top bar and navigation
    (every app; screen layout unchanged).
  - `mesej/{ms,en}.json` `tempah.qr.*`, `tempah.tidakTersedia.*`; task 23 ticked in `.kiro/specs/tempah/tasks.md`.
- **Edited by Claude Code (orchestrator):** `apps/tempah/package.json` + `pnpm-lock.yaml` (`uqr` 0.1.3 MIT, devDependency `jsqr`
  1.4.0 Apache-2.0, installed before the session; D33); `e2e/tempah_qr.py` (new) and its `--aliran qr` hook-up in
  `e2e/tempah-bar-geometri.py`; this log, `kredit.tsv`, D33; the missing session id in the P8-7 log header. No product code.

## Checks run by Claude Code (orchestrator)
- Vitest (Node 22): `qr`, `qr.property`, `keputusanLayout`, `konfig` + `packages/ui` — 23 files, 207/207; whole `@rangka/tempah`
  project 53 files, 604/604. `pnpm -s typecheck` rc 0, `pnpm -s lint` (359 files, no fixes), `semak-i18n` 0 problems.
- **Red control for the sign-in fix:** the new `keputusanLayout.test.ts` against the HEAD `keputusanLayout.ts`: 3 failed / 20
  passed (`keeps ?sumber= from the requested path`, `keeps a deeper path of the same organisation`, `goes through keputusanLayout
  too`); with the new file 23/23.
- WebKit `--aliran qr` (`~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/tempah-bar-geometri.py --db state/p6-demo.db --aliran qr`,
  dev server :3106 with `BETTER_AUTH_URL=http://localhost:3106`): **15/15**. First run 8/9 then stopped: the e2e looked for the
  link by the EN sumber name while the Settings row names every sumber by its BM name (test fixed, not the app). Per face
  (iPhone 13 ms, 320 en): staf gets the refusal panel, no QR, no sumber name; the pentadbir's "Cetak QR" link opens the sheet with
  the org name and both sumber names, no overflow (390/390, 320/320), no target under 44 px; the QR drawn in the page, decoded
  in the browser with `jsqr`, is exactly `http://localhost:3106/o/sk-cempaka-biru?sumber=3fbc66bc-…` and that URL is printed under
  it (288 px / 254 px wide on screen); print media: no header, nav, button or link displayed, QR 264.6 px = 7 cm (≥ 151.2 px =
  4 cm); an inactive `e2e-` sumber shows "Sumber ini tidak tersedia buat masa ini" / "This resource is not available right now"
  on the day view (no table) and on its print page (no QR); a signed-out context opening the decoded URL lands on sign-in with
  `sumber` in `?ke=`, signs in as staf and ends on `/ms|en/o/sk-cempaka-biru?sumber=<id>` with one sumber column. 1440: no
  overflow. The e2e sumber is deleted afterwards.
- Regression: `--aliran staf` 12/12 (sign-in, booking, clash, cancel, rail) after the proxy/layout change.

## Prompt

The prompt text is kept verbatim below.

```text
Task P8-8 (Rangka): implement task 23 of `.kiro/specs/tempah/tasks.md` in `apps/tempah` — requirement R14 (printable QR per sumber) and correctness property P16 from `.kiro/specs/tempah/design.md`. Read R14 in `requirements.md`, P16 and the day-view query params (`sumber=<id>`) in `design.md`, `docs/REKA.md`, and the existing code before writing: `src/app/[locale]/o/[slug]/page.tsx` (day view, `q.sumber`), `src/app/[locale]/o/[slug]/layout.tsx`, `src/lib/keputusanLayout.ts` (`pautanMasuk`), `src/proxy.ts`, `src/domain/paparan.ts` (`pautanHari`), `src/servis/sumber.ts` (`senaraiSumber`, `termasukTidakAktif`), `src/app/[locale]/o/[slug]/tetapan/page.tsx` + `src/komponen/BarisSumber.tsx`, `src/kerangka/PanelTiadaAkses.tsx`, `src/lib/pelayan.ts`, `src/konfig.ts`, `packages/ui/src/kerangka/KerangkaAplikasi.tsx` + `kerangka.module.css`, and how `BETTER_AUTH_URL` / `urlAsasLalai` are used in `packages/aplikasi/src/pelayan.ts`. The end-to-end browser check is written by the orchestrator afterwards; do not write Playwright code.

Packages (decision D33, already installed by the orchestrator — do not add others): `uqr` 0.1.3 (MIT, zero dependencies) is a dependency of `apps/tempah` — use its `encode(text, { ecc, border })` which returns `{ data: boolean[][], size }`; `jsqr` 1.4.0 (Apache-2.0) is a devDependency for tests only, as an independent decoder.

What to build:
1. `src/domain/qr.ts` — pure, no DB, no clock, no Node-only APIs, no network.
   - `urlQrSumber(urlAsas: string, slug: string, sumberId: string): string` — the organisation-scoped day-view URL of that sumber: `<origin>/o/<slug>?sumber=<id>` with the slug path segment and the id query value URL-encoded, and NO locale prefix (the next-intl proxy picks the scanner's language and keeps the query), no other query key, no fragment, nothing secret or personal. `urlAsas` is an http(s) origin; a trailing slash must not produce `//`.
   - `svgQr(teks: string, pilihan)` (or a matrix function + a small path builder) — builds ONE SVG string from `encode()`: a `viewBox` covering the matrix plus a quiet zone of 4 modules, a white background rect and one `<path>` of dark modules drawn with `fill="currentColor"` (colour comes from CSS tokens, no hex in TSX), `shape-rendering="crispEdges"`, `role="img"` with an accessible label passed in. Error correction level and quiet zone come from `konfig.json` (step 5), not constants in code.
   - `src/domain/qr.property.test.ts` — P16: for all slugs (`fc.stringMatching(/^[a-z0-9]+(-[a-z0-9]+)*$/)`) and sumber ids (`fc.stringMatching` or `fc.uuid()`), parsing the URL gives the same origin as `urlAsas`, pathname `/o/<slug>`, exactly one query key `sumber` equal to the id, no hash, no `//` in the path. `numRuns` 200.
   - `src/domain/qr.test.ts` — worked examples, and a decode round trip: render the `encode()` matrix to an RGBA `Uint8ClampedArray` (e.g. 4 px per module, white quiet zone) and decode it with `jsqr`; the decoded text must equal the URL for a real slug/uuid example and for the longest URL the app can produce (slug of the maximum length allowed by the core schema, uuid id).
2. Base URL: the server-side origin is `process.env.BETTER_AUTH_URL ?? tetapanAuth.urlAsasLalai` (the same origin the auth library uses; deploy sets `BETTER_AUTH_URL=https://<host>`). Put this in ONE small server helper (e.g. `urlAsasAplikasi()` in `src/lib/pelayan.ts` or a new `src/lib/urlAsas.ts`) — do not read the env in several places.
3. Print page `src/app/[locale]/o/[slug]/sumber/[id]/cetak/page.tsx` (+ `cetak.module.css`): pentadbir only (`kebenaran(peranan).urusTetapan`; anyone else gets `PanelTiadaAkses`, no sumber data). Look the sumber up org-scoped including inactive ones; unknown id or another organisation's id → `notFound()`. Inactive sumber → the translated "not available" panel (step 4) instead of the sheet. The sheet, laid out for A4 portrait: organisation name, sumber name in BOTH languages (BM first, EN second, whatever the page locale), the QR at least 4 cm square (use a CSS length in `cm` from a token or the module, e.g. 7 cm on paper; on screen it may be smaller but at least 160 px and never wider than the column at 320 px), a one-line bilingual instruction to scan and book, and the URL printed in small text under the QR (so it can be typed). On screen above the sheet: a "Print" button (a tiny client component calling `window.print()`, ≥ 44 px, visible focus ring) and a link back to Tetapan. `@page { size: A4 portrait; margin: … }` and `@media print` rules: the print button, back link, top bar, bottom navigation and left rail are not printed (add the `@media print { display: none }` rules for the bar and nav to the shared skeleton in `packages/ui/src/kerangka/*.module.css` so every app gets them; keep the screen layout unchanged), the sheet is centred, black on white, no shadows. Page `<title>` names the sumber.
4. Inactive sumber on the day view: in `o/[slug]/page.tsx`, when `?sumber=<id>` names a sumber of this organisation that is INACTIVE, show a translated "not available" panel (h1 + short text + link to the organisation day view) instead of the grid; an unknown id keeps today's behaviour (all sumber). A small reusable component (e.g. `src/kerangka/PanelTidakTersedia.tsx`) shared by the print page and the day view. Active sumber + `?sumber=` keeps opening that sumber's grid for today, as now.
5. Sign-in keeps the sumber: today `keputusanLayout`/`pautanMasuk` send a signed-out visitor to `/masuk?ke=/<locale>/o/<slug>`, which drops `?sumber=`. R14 says the scan opens that sumber's day view after sign-in. Fix it: in `src/proxy.ts` set a request header (e.g. `x-rangka-laluan`) to the request pathname + search BEFORE calling the next-intl middleware (its `next()`/`rewrite()` copy `request.headers`, so the header reaches server components; always overwrite any value the client sent). The layout reads it with `headers()` and passes it to `pautanMasuk(locale, slug, laluan)`, which uses it ONLY when it is a same-origin path that equals `/<locale>/o/<slug>` or starts with `/<locale>/o/<slug>/` or `/<locale>/o/<slug>?`, otherwise falls back to `/<locale>/o/<slug>` as now. Unit tests in `keputusanLayout.test.ts` for: `?sumber=` kept, another slug refused, `//evil.example` refused, absent header → old URL.
6. Entry point: in Tetapan, each sumber row (`BarisSumber.tsx`) gets a "Print QR" link to `sumber/<id>/cetak` (next-intl `Link`, `prefetch={false}`), with an accessible name that includes the sumber name, ≥ 44 px target, and it must not make the row overflow at 320 px. Shown for active sumber only.
7. Config: `apps/tempah/konfig.json` `tetapan.qr` = `{ "ecc": "M", "zonSenyap": 4 }` with a zod schema and a loader in `src/konfig.ts` that names the field on error (same pattern as `muatTetapanLaporan`), plus a test in `src/konfig.test.ts`.
8. Texts: every new string in `apps/tempah/mesej/{ms,en}.json` under `tempah.qr.*` and `tempah.tidakTersedia.*` (print button, back link, link label "Cetak QR"/"Print QR" with `{nama}`, instruction line, page title, QR accessible label, not-available heading/text/link). Natural school Malay ("Cetak QR", "Imbas untuk menempah", "Sumber ini tidak tersedia buat masa ini"). The bilingual instruction on the sheet uses the ms text and the en text together (read both locales' messages, do not hard-code). `node scripts/semak-i18n.mjs` must pass. CSS tokens only, no raw hex, no `backdrop-filter`, no `filter: blur`.

Do NOT change `PapanTempah.tsx`, `BarTempah.tsx`, `tatal.ts`, `GridSlot.tsx` or `barTempah.module.css` (their geometry is locked by an e2e check). Do not change the report, CSV or booking services.

When done: tick task 23 in `.kiro/specs/tempah/tasks.md` ONLY IF everything above is in place, run the vitest files you added or changed (`pnpm -s vitest run <files>`), `pnpm -s typecheck`, `pnpm -s lint`, `node scripts/semak-i18n.mjs`, and report the files you wrote and any check that failed. One allow-listed command per call (no `;`, `&&` or pipes).
```

# Rekod keputusan — Rangka

Format: **keputusan** · sebab · ukuran · Undur. Sumber asal: PRD §4.2 (`docs/PRD-hackathon-kiroween-2026-pemilik-join-1-n.md`).

## D1 — Stack: pnpm monorepo, Next.js App Router + TypeScript + SQLite/Drizzle + better-auth + next-intl + Tailwind (1 Nov 2026)
- **Keputusan:** `packages/teras` (rangka), `packages/ui`, `apps/<a>`, `apps/<b>`, `apps/laman`; Next.js (App Router), TypeScript ketat,
  SQLite melalui Drizzle ORM (migrasi), better-auth (MIT) untuk log masuk/peranan, next-intl untuk BM/EN, Tailwind + komponen gaya
  shadcn/ui (MIT) disalin ke `packages/ui`, vitest + Playwright WebKit (iPhone 13).
- **Sebab:** satu bahasa seluruh repo (Kiro dan juri mudah membaca); SQLite = satu kontena tanpa pangkalan data luar; semua pustaka
  MIT/Apache matang; struktur monorepo menunjukkan "rangka + dua aplikasi" (Skeleton Crew) secara terus pada pokok fail.
- **Ukuran:** gerbang `scripts/gerbang-ujian.sh` (P2) hijau tempatan + Depot CI; `.depot/workflows/gerbang.yml` = templat pnpm-web.
- **Undur:** pakej ditukar satu-satu (cth Drizzle → Kysely) melalui keputusan baharu; tiada data pelanggan (data demo rekaan sahaja).

## D2 — Kiro CLI = pembina kod produk; Claude = penulis spec/prompt, penyemak, penguji (1 Nov 2026)
- **Keputusan:** kod dalam `apps/`, `packages/`, `konsep/` dijana melalui `kiro-cli chat --no-interactive` (akaun Kiro pemilik,
  versi dipin dalam `docs/KIRO-SETUP.md`). Setiap sesi dilog ke `docs/kiro/sesi/`, kredit ke `docs/kiro/kredit.tsv`. Ciri Kiro dipakai
  secara sengaja: specs (`.kiro/specs/`), steering, hooks, ejen CLI tersuai, pelayan MCP sendiri.
- **Sebab:** syarat Kiroween "insufficient use of Kiro = DQ" + kriteria Pelaksanaan Teknologi (20%) = kedalaman guna Kiro; log sesi
  menjadi bukti dan jawapan "explain test".
- **Ukuran:** gerbang pelari menolak perubahan `apps|packages|konsep` tanpa log sesi baharu; `kiro-cli 2.37.0` dipasang (`--version`).
- **Undur:** Kiro tidak tersedia (log masuk/kredit) → potongan TERSEKAT dan menunggu pemilik; tiada laluan kod tanpa Kiro.

## D3 — Arah visual "rangka yang kelihatan" + tiga lakaran konsep statik (1 Nov 2026, P1)
- **Keputusan:** token + taip + reka letak dalam `docs/REKA.md` (kapur/papan/pensel/semak, Bricolage Grotesque + Atkinson Hyperlegible);
  satu unsur berani = garis ukur pensel kuning yang menandakan bahagian RANGKA lawan bahagian APLIKASI. Lakaran `konsep/k{1,2,3}/`
  berkongsi `konsep/rangka.css` (bukti struktur rangka sama, aplikasi berbeza). Cadangan K1 (Tempah + Hadir).
- **Sebab:** kategori Skeleton Crew dinilai pada "rangka + dua aplikasi berbeza" — garis ukur menjadikan itu kelihatan dalam setiap
  tangkapan/video; bahan dunia sekolah Malaysia (papan hitam, pensel, dakwat semak) memberi identiti yang tidak generik.
- **Ukuran:** `scripts/tangkap-konsep.py` (WebKit iPhone 13 + 1440 + 320 px, tunggu 3 s, limpahan sebelum/selepas tatal) LULUS.
- **Undur:** pemilik memilih konsep lain / menolak arah → REKA.md diganti sebelum P4 (`packages/ui` belum wujud; kos = lakaran sahaja).

## D4 — Kredit Kiro: pelan FREE (50) dipakai dahulu; model `auto` (1 Nov 2026, P1)
- **Keputusan:** sehingga kod Kiroween ditebus, setiap potongan dijalankan dengan model `auto` (1.0×) dan prompt satu-tugasan yang
  padat; `/usage` dibaca sebelum/selepas dan direkod dalam `docs/kiro/kredit.tsv`.
- **Sebab:** P1 memakai 16.45 kredit (empat sesi); baki pelan FREE tidak cukup untuk P2–P11 — kredit Kiroween (4,000) wajib sebelum P3.
- **Ukuran:** baris `kredit.tsv` setiap potongan; baki < 10 tanpa kredit Kiroween → potongan berikutnya TERSEKAT (bukan tulis kod sendiri).
- **Undur:** model lebih murah (`claude-haiku-4.5` 0.4×) untuk tugasan kecil jika kredit ketat — direkod sebagai keputusan baharu.

## D5 — Konsep K1 dipilih: aplikasi A = `apps/tempah`, aplikasi B = `apps/hadir` (1 Nov 2026, P2)
- **Keputusan:** K1 (Tempah + Hadir) dengan arah visual D3. Folder `apps/tempah` (P6–P8), `apps/hadir` (P9–P11); spec `.kiro/specs/tempah`,
  `.kiro/specs/hadir`. Spec rangka `.kiro/specs/rangka-teras/` ditulis pembina (Claude), kod dijana Kiro tugasan demi tugasan.
- **Sebab:** jawapan flag arah visual 1 Nov 05:58 UTC (penilai flag): teruskan dengan cadangan pembina = K1; dua bentuk data paling
  berbeza (sumber×masa vs orang×sesi) = bukti kepelbagaian Skeleton Crew paling jelas.
- **Ukuran:** P6/P9 dicipta melalui penjana P5; gerbang menyemak spec aplikasi wujud.
- **Undur:** pemilik menukar ke K2/K3 sebelum P6 → hanya nama folder + spec aplikasi berubah; rangka (P2–P5) kekal.

## D6 — Alat repo: pnpm 12.9.1 (dipin `packageManager`), Biome untuk lint, vitest projek per pakej, Node 22 (1 Nov 2026, P2)
- **Keputusan:** satu `biome.json` (lint + format) dan bukan ESLint; mesej di `<pakej>/mesej/{ms,en}.json`; `scripts/semak-i18n.mjs`
  tanpa kebergantungan; `scripts/gerbang-ujian.sh` = satu gerbang untuk hos dan Depot CI.
- **Sebab:** Biome satu binari pantas (CPU hos dikongsi), tiada plugin; pnpm 12.9.1 = versi templat Depot `gerbang.yml`.
- **Ukuran:** `bash scripts/gerbang-ujian.sh` hijau tempatan + Depot.
- **Undur:** tukar ke ESLint = keputusan baharu + `eslint.config.*` (dibenarkan skop gerbang).

## D7 — DB teras: SQLite melalui `@libsql/client` + Drizzle; auth better-auth; `@rangka/teras` dipecah dua entri (1 Nov 2026, P3)
- **Keputusan:** `drizzle-orm/libsql` (bukan better-sqlite3); jadual better-auth dinamakan `pengguna/sesi/akaun/pengesahan`;
  `@rangka/teras` = selamat pelayar (i18n, peranan, skema tetapan), `@rangka/teras/pelayan` = DB/auth/servis/audit;
  `migrasiDb(db, folder)` menerima folder (app menghantar `<repo>/packages/teras/drizzle`, override `RANGKA_MIGRASI_DIR`).
  Tetapan lalai = `packages/teras/tetapan.lalai.json`; data demo = `packages/teras/benih.json` (`pnpm seed`, idempoten);
  had audit skrin = `apps/laman/konfig.json`.
- **Sebab:** libsql membawa binari prabina (tiada skrip binaan — pnpm `allowBuilds` dan Depot CI kekal ringkas); komponen klien
  (navigasi next-intl) mengimport `@rangka/teras`, jadi kod node/DB tidak boleh berada dalam entri itu; Turbopack menulis semula
  `import.meta.url` sehingga laluan migrasi relatif gagal ("Module not found: ../../drizzle", diukur pelayan dev).
- **Ukuran:** 120 ujian vitest (FK cascade, peranan, audit, tetapan, sign-up/sign-in, benih idempoten, sasaran selamat); pelayan dev
  sebenar: sign-in salah 401, betul → sesi; WebKit iPhone 13 simpan tetapan berjaya.
- **Undur:** tukar pemacu = ganti `sambung.ts` (skema Drizzle sama); revert komit P3 satu demi satu.

## D8 — Waktu operasi = medan teks HH:MM 24 jam, bukan `type="time"`; fon melalui `next/font/google` (1 Nov 2026, P3 baiki)
- **Keputusan:** `MedanWaktu` memakai `<input type="text" pattern="HH:MM" maxLength=5>` (pattern sama dengan `skemaWaktu` pelayan);
  ralat pelayan `waktuOperasi.<hari>.<buka|tutup>` dipetakan ke baris hari (`ralatMap.ts`). Bricolage Grotesque + Atkinson Hyperlegible
  dimuat `next/font/google` dalam layout `[locale]` → pemboleh ubah `--fon-*-muat`, token `--fon-tajuk/--fon-badan` merujuknya.
- **Sebab:** penyemak P3: WebKit melukis `8:00:00 PG` walaupun `step=60` (diukur semula selepas `step` ditambah) dan nilai terpotong
  pada 390 px; jadual sekolah/kedai Malaysia ditulis 24 jam. Fon sebelum ini hanya dinamakan, tidak pernah dimuat.
- **Ukuran:** WebKit iPhone 13: `08:00`/`12:15` penuh, `25:99` → 2 `aria-invalid` + mesej; `document.fonts` = kedua-dua fon `loaded`.
- **Undur:** kembalikan `type="time" step={60}` dalam `MedanWaktu.tsx` (skema pelayan tidak berubah).

## D9 — vitest 4.1.12 + override berskop `@esbuild-kit/core-utils>esbuild` 0.25.12 (7 Nov 2026, autopilot rangka-dependabot P1)
- **Keputusan:** `vitest` dipin `4.0.5` → `4.1.12` di 3 package.json (dalam major 4; `@vitest/mocker` ikut 4.1.12). `pnpm-workspace.yaml`
  `overrides: "@esbuild-kit/core-utils>esbuild": "0.25.12"` (berskop; esbuild lain tidak disentuh). Ini PENYELENGGARAAN
  KEBERGANTUNGAN oleh autopilot (projek `rangka-dependabot` #1382), bukan kerja Kiro.
- **Sebab:** amaran Dependabot GHSA-5xrq-8626-4rwp (kritikal), GHSA-82fw-gwwq-j7x9, GHSA-qxg6 (vitest/mocker < 4.1.12) dan
  GHSA-67mh-4wv8-2f99 (esbuild 0.18.20 melalui drizzle-kit 0.31.11 → @esbuild-kit, drizzle-kit sudah terbaru). Semua alat dev.
- **Ukuran:** lock = vitest/@vitest/mocker 4.1.12, esbuild 0.25.12/0.28.2 (`semak-lock.py` rc 0); `scripts/gerbang-ujian.sh` LULUS
  (16 fail / 135 ujian); `db:jana` = "No schema changes", tiada fail drizzle baharu.
- **Undur:** `git revert <komit>` → `pnpm install --frozen-lockfile`. Override pecah drizzle-kit kelak = buang blok `overrides` sahaja.
- **Hasil (P2, 7 Nov 05:40 UTC):** Dependabot menandakan 11/11 amaran `fixed` (05:37:50–52Z); `state=open` 0, `state=dismissed` 0.

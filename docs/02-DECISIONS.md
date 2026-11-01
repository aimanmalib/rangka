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

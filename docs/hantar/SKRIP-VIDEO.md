# Skrip video demo — Kiroween 2026

> Templat seragam (D36, D86). Piawai video **V1–V10** = `~/hackathon/docs/PENANDA-ARAS-ENTRI.md` (rujuk nombor, jangan salin).
> Had panjang = `hantar.json` `video[].had_saat` (V1). UI SEBENAR aplikasi sahaja — rakaman atau tangkapan keadaan sebenar yang
> disusun ikut kaedah v2 (V9, `~/bifrost-meter-video-baru/README.md`) — kecuali `POLISI-AI.md` membenarkan lain. Sari kata Inggeris dibakar (V7).

- **Sasaran panjang:** ≤ 2:35 (had acara 3:00; gerbang juri pusingan 2: ≤ 175 s). v2 = 1:55.
- **Akhir v2 (J6, 1 Dis 2026):** `rangka-video-v2.mp4` (+ `.srt`) dalam folder FILE DROP (`$VP_FILEDROP`). v1 = `rangka-video-akhir.mp4` KEKAL sebagai sandaran
  (jangan tindih). Keputusan + ukuran: `docs/02-DECISIONS.md` D111 (v1: D97, D98, D101). Angka di skrin = `docs/kiro/angka-beku.md`.
- **Cerita (V7, V9):** bingkai 0 = produk SEBENAR di telefon, sudah log masuk → kekunci X melukis rangka → siapa + kenapa (10,238 sekolah,
  bersumber) dalam 20 s pertama → Tempah → Hadir dari demo HIDUP (`hadir-rangka.sasateguh.com`) → satu label X-ray dibaca → tiga penyewa →
  lima spec + rakaman SEBENAR Kiro (≤ 15 s, dizum, tanpa ringkasan penutup) → fail sebenar + angka beku → kad akhir (label AI, peranan Claude Code).
- **Narasi (V2):** suara klon pemilik (ElevenLabs, EN, `vp suara`; baris yang teksnya sama dipakai semula dari cache), diisytihar pada kad akhir.
- **Audio (V3–V6, V8):** tanpa muzik; SFX Kenney CC0 sahaja (klik, hentak lembut); −16.5 LUFS, puncak ≤ −1.5 dBTP (`siap.sh`).

## Babak (v2)

| # | Masa | Di skrin (UI SEBENAR) | Kapsyen / teks (EN) |
|---|---|---|---|
| 1 | 0:00–0:07 | Tempah di telefon (demo hidup, "Try as teacher"), kekunci X → skrin X-ray menyapu dari atas | "A room booking app for a school office." |
| 2 | 0:07–0:26 | Tempah + Hadir X-ray sebelah-menyebelah; 10,238 dengan sumber data.gov.my; tanda + "Rangka" | "One skeleton, two apps." |
| 3 | 0:26–0:41 | Telefon Tempah (tangkapan v1, `tangkap.py`): pilih → hantar → bertindih (zum) → kelulusan | 4 tajuk `garis.json teks.tempah_h`; fakta R7/P10 |
| 4 | 0:41–0:52 | Projektor Hadir 1440 dari demo hidup (bar alamat produksi; alamat + QR yang membawa slug demo ditutup, `tutup_alamat.py`) → telefon taip kod → berjaya → kiraan naik | "The code changes. The count goes up." |
| 5 | 0:52–1:06 | Zum pada SATU label X-ray (skeleton · table · R7 · session P4b-2 · 12.99 credits), bahagiannya dinamakan; 57 % / 49 % | "Every yellow label is a receipt." |
| 6 | 1:06–1:14 | Tetapan → sekolah, bengkel, rumah hantu (berisi bilik sejak J4) | "Same code. Name, colour, rooms and hours from settings." |
| 7 | 1:14–1:32 | Lima spec (`angka.mjs`) + hook `postToolUse`; rakaman P12c-2 0–72 s dalam dua potongan dizum (`rakaman.potongan`) + tiga baris alat sebenar | jam UTC + 5.73 kredit + nota kelajuan |
| 8 | 1:32–1:48 | 3 kad fail sebenar (sifat P10, hook, `bahasa.md`) → 6 angka beku | `scripts/angka.mjs` = `angka-beku.md` |
| 9 | 1:48–1:55 | Kad akhir: logo, 3 URL + repo, kredit, suara klon, "Product code written by Kiro", peranan Claude Code | |

## Cara menghasilkan semula

Semua dari `docs/hantar/video/` (Node 22 di hadapan PATH; pelayar melalui `~/ops/autopilot/bin/ujian-pelayar.sh`).

1. **Tangkap v2** (demo HIDUP, butang "Try as" awam, dalam had kadar demo; melalui baris gilir pelayar hos): `python3
   docs/hantar/video/tangkap_v2.py` kemudian `python3 docs/hantar/video/tutup_alamat.py` (tutup slug demo pada projektor).
   Babak Tempah dan tetapan masih dari tangkapan tempatan v1 di bawah.
   **Tangkap v1** (DB salinan benih, BUKAN DB demo): `RANGKA_DB_URL=file:$PWD/state/video/demo.db pnpm seed`, pelayan dev Tempah :3156 + Hadir :3152
   atas DB itu (arahan dalam kepala `tangkap.py`), kemudian `python3 docs/hantar/video/tangkap.py --db state/video/demo.db`. Skrin galeri
   (`state/galeri/mentah`, `scripts/galeri/tangkap.py`) disalin oleh `python3 bina.py` (+ `work/bukti.js`: angka + petikan fail).
   Benih semula = hentikan pelayan dev DAHULU (ia memegang fail DB lama → log masuk gagal); `--sahaja tempah` = babak Tempah sahaja.
2. **Suara:** `vp suara .` (cache sha256 — tukar ayat dalam `skrip.json` sahaja menjana semula baris itu; banding "dibaca/didengar").
3. **Garis masa:** `garis.json` (masa babak, mula suara, peristiwa diikat pada perkataan, teks skrin). `vp data .` → `vp pegun . l <t>…` untuk semak.
4. **Render:** `vp render . l --selari 3` → `vp bunyi .` → `VP_FILEDROP=work vp gabung .` → `bash siap.sh` (tindih rakaman Kiro, LUFS, ukur,
   salin ke `$VP_FILEDROP/rangka-video-v2.mp4`).
5. **Bukti enjin (JANA):** dari akar repo, `pakej video akhir . --masuk <video siap>` → `video/demo.mp4` (loudnorm dua laluan, imej disalin
   tanpa diubah) + `video/JANA.json` (asal suara setiap baris, ukuran V3–V5, sha256 fail juri). Filem TIDAK dibina semula (D101).

# Skrip video demo — Kiroween 2026

> Templat seragam (D36, D86). Piawai video **V1–V10** = `~/hackathon/docs/PENANDA-ARAS-ENTRI.md` (rujuk nombor, jangan salin).
> Had panjang = `hantar.json` `video[].had_saat` (V1). UI SEBENAR aplikasi sahaja — rakaman atau tangkapan keadaan sebenar yang
> disusun ikut kaedah v2 (V9, `~/bifrost-meter-video-baru/README.md`) — kecuali `POLISI-AI.md` membenarkan lain. Sari kata Inggeris dibakar (V7).

- **Sasaran panjang:** 2:26 (had acara 3:00; `hantar.json` `had_saat` 180 − margin; juri §7: 2:20–2:40, maks 2:50).
- **Akhir P15c (22 Nov 2026):** `~/portal/uploads/rangka-video-akhir.mp4` (+ `.srt`); draf P15 = `rangka-video-draf.mp4`. Sumber = folder
  `video/` (kit `vp`, `~/ops/video-pembelajaran`). Semakan bingkai P15c dan pembaikannya: `docs/02-DECISIONS.md` D98.
- **Cerita (V7, V9):** bingkai 0 = dua skrin log masuk dua aplikasi berbeza, lima bahagian yang sama (masalah) → Tempah → Hadir → X-ray →
  tetapan + tiga penyewa → rakaman SEBENAR Kiro membina aplikasi ketiga → fail sebenar + angka dari repo → kad akhir (label AI, tiada muzik).
- **Narasi (V2):** suara klon pemilik (ElevenLabs, EN), diisytihar pada kad akhir — `POLISI-AI.md` keputusan 3.
- **Audio (V3–V6, V8):** tanpa muzik; SFX Kenney CC0 sahaja (klik, hentak lembut); −16.5 LUFS, puncak ≤ −1.5 dBTP (`video/siap.sh`).

## Babak

| # | Masa | Di skrin (UI SEBENAR) | Kapsyen / teks (EN) |
|---|---|---|---|
| 0 | 0:00–0:10 | Log masuk Tempah + Hadir sebelah-menyebelah (WebKit iPhone 13), garis ukur "same skeleton, two apps", 5 cip | "Every small system starts with the same five parts." |
| 1 | 0:10–0:30 | Telefon Tempah: grid → pilih 2 slot + tajuk → hantar (menunggu) → tab kedua slot sama = Clash (zum) → Kelulusan (permintaan di atas) → "Approved, not started" | 4 tajuk dari `garis.json teks.tempah_h`; fakta R7/P10 |
| 2 | 0:30–0:42 | Projektor Hadir 1440: kod A → kod B (putar) → telefon taip kod B → berjaya → kiraan 1/9 → 3/9 | "The code changes. The count goes up." |
| 3 | 0:42–0:58 | Kekunci X ditekan → X-ray Tempah lalu Hadir (label sesi Kiro); 57 % / 48 % dari `scripts/angka.mjs` | "Yellow = the skeleton." |
| 4 | 0:58–1:11 | Tetapan Tempah + Hadir → tiga penyewa (sekolah, bengkel, rumah hantu): bahagian ATAS paparan hari sahaja (nama, warna, tarikh — hanya sekolah ada sumber benih; D98) | senarai medan tetapan sebenar |
| 5 | 1:11–1:50 | Rakaman SEBENAR P12c-2 (asciinema → agg, senggang dipotong 3 s, dipercepat ~2.4×) dalam bingkai; zum 1.5× (`garis.json` `rakaman.zum`) semasa panggilan alat disebut | jam UTC + 5.73 kredit + nota kelajuan |
| 6 | 1:50–2:14 | 7 kad fail sebenar (`bukti.json`: spec R7, sifat P10, ujian sifat, ejen allowedCommands, hooks, mcp.json, log sesi) → 6 angka | angka dari `scripts/angka.mjs` |
| 7 | 2:14–2:26 | Kad akhir: logo, 3 URL + repo, kredit, "Narration: AI clone of my own voice (ElevenLabs) · no music" | |

## Cara menghasilkan semula

Semua dari `docs/hantar/video/` (Node 22 di hadapan PATH; pelayar melalui `~/ops/autopilot/bin/ujian-pelayar.sh`).

1. **Tangkap** (DB salinan benih, BUKAN DB demo): `RANGKA_DB_URL=file:$PWD/state/video/demo.db pnpm seed`, pelayan dev Tempah :3156 + Hadir :3152
   atas DB itu (arahan dalam kepala `tangkap.py`), kemudian `python3 docs/hantar/video/tangkap.py --db state/video/demo.db`. Skrin galeri
   (`state/galeri/mentah`, `scripts/galeri/tangkap.py`) disalin oleh `python3 bina.py` (+ `work/bukti.js`: angka + petikan fail).
   Benih semula = hentikan pelayan dev DAHULU (ia memegang fail DB lama → log masuk gagal); `--sahaja tempah` = babak Tempah sahaja.
2. **Suara:** `vp suara .` (cache sha256 — tukar ayat dalam `skrip.json` sahaja menjana semula baris itu; banding "dibaca/didengar").
3. **Garis masa:** `garis.json` (masa babak, mula suara, peristiwa diikat pada perkataan, teks skrin). `vp data .` → `vp pegun . l <t>…` untuk semak.
4. **Render:** `vp render . l --selari 3` → `vp bunyi .` → `VP_FILEDROP=work vp gabung .` → `bash siap.sh` (tindih rakaman Kiro, LUFS, ukur,
   salin ke FILE DROP).
5. **Bukti enjin (JANA):** dari akar repo, `pakej video akhir . --masuk <video siap>` → `video/demo.mp4` (loudnorm dua laluan, imej disalin
   tanpa diubah) + `video/JANA.json` (asal suara setiap baris, ukuran V3–V5, sha256 fail juri). Filem TIDAK dibina semula (D101).

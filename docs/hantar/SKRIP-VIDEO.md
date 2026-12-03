# Skrip video demo — Kiroween 2026

> Templat seragam (D36, D86). Piawai video **V1–V10** = `~/hackathon/docs/PENANDA-ARAS-ENTRI.md` (rujuk nombor, jangan salin).
> Had panjang = `hantar.json` `video[].had_saat` (V1). UI SEBENAR aplikasi sahaja — rakaman atau tangkapan keadaan sebenar yang
> disusun ikut kaedah v2 (V9, `~/bifrost-meter-video-baru/README.md`) — kecuali `POLISI-AI.md` membenarkan lain. Sari kata Inggeris dibakar (V7).

- **Sasaran panjang:** ≤ 2:35 (had acara 3:00; gerbang juri pusingan 2: ≤ 175 s). v2 = 1:55, v3 = 2:02.
- **Akhir v2 (J6, 1 Dis 2026):** `rangka-video-v2.mp4` (+ `.srt`) dalam folder FILE DROP (`$VP_FILEDROP`). v1 = `rangka-video-akhir.mp4` KEKAL sebagai sandaran
  (jangan tindih). Keputusan + ukuran: `docs/02-DECISIONS.md` D111 (v1: D97, D98, D101). Angka di skrin = `docs/kiro/angka-beku.md`.
- **v3 (3 Dis 2026, cawangan `video-v3`, menunggu semakan pemilik):** `rangka-video-v3.mp4` (+ `.srt`) dalam FILE DROP; v2 dan v1 tidak
  ditindih. Beza dengan v2 sahaja: (1) grid Tempah telefon ditangkap semula dari demo hidup dengan sel **Free** (v2 dirakam selepas slot
  terakhir hari itu: setiap sel "Not bookable"; `tangkap_v3.py` membuka hari pertama selepas hari ini yang ada sel Free); (2) angka =
  pembekuan ketiga (c3c59cd) di skrin dan dalam narasi; (3) rentak baharu 1:14–1:21: butang demo ketiga "Try the haunted house"
  ditekan → salinan peribadi Rumah Hantu Bukit Kabus; (4) baris penutup dibaca "…room for a third app." (v2: "third" didengar
  "tip"/"tail"; v3 = satu daripada lapan ambilan, bacaan berkoma, yang ketiga-tiga penyalin — Scribe, whisper small.en, whisper medium —
  dengar "third"); (5) kad akhir = URL + empat baris: bait, suara klon AI, "Product code written by Kiro", "Claude Code ran the pipeline and
  assembled this video" (draf v3 "Product code and docs written by Kiro" ditolak: Claude Code menulis kebanyakan dokumen, `AI_USAGE.md`);
  (6) babak Hadir 0:41–0:52 ditangkap semula: v2 mendaftar dengan kuki pentadbir demo sendiri, yang bukan dalam senarai jangkaan, jadi
  projektor kekal "0/9 present" dan hanya "+1 extra" muncul (juri bebas, 3 Dis). v3 = sesi TERBUKA benih "Perhimpunan Mingguan" dalam
  salinan baharu + telefon TANPA kuki → "Join this session" (demo R11) → taip kod projektor → 4/9 → 5/9, cincin kuning pada kiraan.
- **Cerita (V7, V9):** bingkai 0 = produk SEBENAR di telefon, sudah log masuk → kekunci X melukis rangka → siapa + kenapa (10,238 sekolah,
  bersumber) dalam 20 s pertama → Tempah → Hadir dari demo HIDUP (`hadir-rangka.sasateguh.com`) → satu label X-ray dibaca → tiga penyewa →
  butang demo rumah hantu (v3) → lima spec + rakaman SEBENAR Kiro (≤ 15 s, dizum, tanpa ringkasan penutup) → fail sebenar + angka beku →
  kad akhir (v3: peranan Kiro dan Claude Code + URL).
- **Narasi (V2):** suara klon pemilik (ElevenLabs, EN, `vp suara`; baris yang teksnya sama dipakai semula dari cache). v2 mengisytiharnya
  pada kad akhir, dan v3 juga ("Narration: AI clone of my own voice (ElevenLabs) · no music", baris yang dipetik `AI_USAGE.md`).
- **Audio (V3–V6, V8):** tanpa muzik; SFX Kenney CC0 sahaja (klik, hentak lembut); −16.5 LUFS, puncak ≤ −1.5 dBTP (`siap.sh`).

## Babak (v3)

| # | Masa | Di skrin (UI SEBENAR) | Kapsyen / teks (EN) |
|---|---|---|---|
| 1 | 0:00–0:07 | Tempah di telefon (demo hidup, "Try as teacher", hari esok dengan sel Free; `tangkap_v3.py`), kekunci X → skrin X-ray menyapu dari atas | "A room booking app for a school office." |
| 2 | 0:07–0:26 | Tempah + Hadir X-ray sebelah-menyebelah (tangkapan v3: label aplikasi 56 % / 48 %); 10,238 dengan sumber data.gov.my; tanda + "Rangka" | "One skeleton, two apps." |
| 3 | 0:26–0:41 | Telefon Tempah (tangkapan v1, `tangkap.py`): pilih → hantar → bertindih (zum) → kelulusan | 4 tajuk `garis.json teks.tempah_h`; fakta R7/P10 |
| 4 | 0:41–0:52 | Projektor Hadir 1440 dari demo hidup, sesi terbuka benih "Perhimpunan Mingguan" (bar alamat produksi; alamat + QR yang membawa slug demo ditutup, kotak diukur pada halaman, `tutup_alamat.py`) → kod bertukar (4/9) → telefon tanpa kuki yang menyertai sesi sebagai ahli taip kod → berjaya → kiraan 4/9 → 5/9 dengan cincin kuning (`tangkap_v3.py projektor`, 3 Dis) | "The code changes. The count goes up." |
| 5 | 0:52–1:06 | Zum pada SATU label X-ray (skeleton · table · R7 · session P4b-2 · 12.99 credits; kedudukan dari `kotak.json`), bahagiannya dinamakan; angka peratus rangka dari `bukti.js` | "Every yellow label is a receipt." |
| 6 | 1:06–1:14 | Tetapan → sekolah, bengkel, rumah hantu (berisi bilik sejak J4) | "Same code. Name, colour, rooms and hours from settings." |
| 6b | 1:14–1:21 | BAHARU v3: halaman log masuk Tempah (demo hidup, `?demo=1`), butang ketiga "Try the haunted house" ditekan (riak pada kotak butang sebenar) → grid salinan peribadi Rumah Hantu Bukit Kabus (bar ungu; Hall of Mirrors, Coffin Room, Bone Corridor; sel Free) | "Same skeleton, another tenant." → "Your own haunted house." |
| 7 | 1:21–1:39 | Lima spec (`angka.mjs`) + hook `postToolUse`; rakaman P12c-2 0–72 s dalam dua potongan dizum (`rakaman.potongan`) + tiga baris alat sebenar | jam UTC + 5.73 kredit + nota kelajuan |
| 8 | 1:39–1:55 | 3 kad fail sebenar (sifat P10, hook, `bahasa.md`) → 6 angka beku (pembekuan ketiga) | `scripts/angka.mjs` = `angka-beku.md` |
| 9 | 1:55–2:02 | Kad akhir: logo, "One skeleton, two apps, and room for a third app.", 3 URL + repo, bait + "Narration: AI clone of my own voice (ElevenLabs) · no music" + "Product code written by Kiro · every session logged in docs/kiro/sesi" + "Claude Code ran the pipeline and assembled this video · AI_USAGE.md" | |

## Cara menghasilkan semula

Semua dari `docs/hantar/video/` (Node 22 di hadapan PATH; pelayar melalui `~/ops/autopilot/bin/ujian-pelayar.sh`).

1. **Tangkap v3** (demo HIDUP, empat tekanan butang demo + satu "Join this session"; melalui baris gilir pelayar hos): `~/ops/autopilot/bin/ujian-pelayar.sh
   python3 docs/hantar/video/tangkap_v3.py` → `v3-*.png` + `work/aset/kotak.json` (kotak butang rumah hantu, label X-ray). Nilai =
   `tangkap.json` `v3`. Babak projektor Hadir = bahagian `projektor` (satu tekanan "Try as admin" + satu "Join this session"; slug ditutup
   terus oleh `tutup_alamat.tutup()`, kotak dalam `kotak.json` `hadir_tutup`; ulang tutup = `python3 docs/hantar/video/tutup_alamat.py --v3`).
   `tangkap_v2.py hadir` (v2) mendaftar dengan kuki pentadbir sendiri = "+1 extra", bukan kiraan naik: jangan guna untuk babak ini.
   Babak Tempah dan tetapan masih dari tangkapan tempatan v1 di bawah.
   **Tangkap v1** (DB salinan benih, BUKAN DB demo): `RANGKA_DB_URL=file:$PWD/state/video/demo.db pnpm seed`, pelayan dev Tempah :3156 + Hadir :3152
   atas DB itu (arahan dalam kepala `tangkap.py`), kemudian `python3 docs/hantar/video/tangkap.py --db state/video/demo.db`. Skrin galeri
   (`state/galeri/mentah`, `scripts/galeri/tangkap.py`) disalin oleh `python3 bina.py` (+ `work/bukti.js`: angka + petikan fail).
   Benih semula = hentikan pelayan dev DAHULU (ia memegang fail DB lama → log masuk gagal); `--sahaja tempah` = babak Tempah sahaja.
   `python3 bina.py --bukti` = `work/bukti.js` sahaja (angka + petikan fail), untuk checkout tanpa `state/galeri/mentah`.
2. **Suara:** `vp suara .` (cache sha256 — tukar ayat dalam `skrip.json` sahaja menjana semula baris itu; banding "dibaca/didengar").
3. **Garis masa:** `garis.json` (masa babak, mula suara, peristiwa diikat pada perkataan, teks skrin). `vp data .` → `vp pegun . l <t>…` untuk semak.
4. **Render:** `vp render . l --selari 3` → `vp bunyi .` → `VP_FILEDROP=work vp gabung .` → `bash siap.sh <keluar.mp4>` (tindih rakaman Kiro,
   LUFS, ukur, `.srt` di sebelahnya). v3 menjalankan langkah yang sama sebagai SATU kerja `berat` (kerja berat bukan di hos):
   `berat-render.sh` menyalin bahan (pentas, aset, suara, kit vp, SFX, rakaman) ke folder sementara dan menjalankan `berat-jalan.sh`
   di Depot (`--hanya depot`: kolam bukan root, tiada ffmpeg/pip); hasil → `~/kolam-hasil/<id>/rangka-video-v3.mp4` (+ `.srt`).
5. **Bukti enjin (JANA):** dari akar repo, `pakej video akhir . --masuk <video siap>` → `video/demo.mp4` (loudnorm dua laluan, imej disalin
   tanpa diubah) + `video/JANA.json` (asal suara setiap baris, ukuran V3–V5, sha256 fail juri). Filem TIDAK dibina semula (D101).

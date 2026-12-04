<p align="center"><img src="docs/images/logo.svg" width="112" height="112" alt="Logo Rangka"></p>

<h1 align="center">Rangka</h1>

<p align="center"><a href="https://github.com/aimanmalib/rangka/actions/workflows/ci.yml"><img src="https://github.com/aimanmalib/rangka/actions/workflows/ci.yml/badge.svg" alt="CI"></a> <a href="LICENSE"><img src="https://img.shields.io/badge/lesen-MIT-2C5749" alt="Lesen: MIT"></a> <img src="https://img.shields.io/badge/Kiroween%202026-Skeleton%20Crew-F2B705" alt="Kiroween 2026, Skeleton Crew"></p>

<p align="center"><b>Satu rangka dwibahasa, dua aplikasi berbeza yang pejabat sekolah boleh guna dari telefon.</b> · <i>One bilingual skeleton, two different apps a school office can run on a phone.</i><br>
<a href="https://youtu.be/EYYB7c-8pg4"><b>▶︎ video demo, 122 s</b></a> · <a href="https://rangka.sasateguh.com/ms"><b>laman hidup</b></a> · <a href="https://tempah-rangka.sasateguh.com/ms/masuk?demo=1">demo Tempah</a> · <a href="https://hadir-rangka.sasateguh.com/ms/masuk?demo=1">demo Hadir</a> · <a href="#enam-langkah-untuk-juri">enam langkah untuk juri</a> · <a href="docs/deck.pdf">dek (PDF)</a> · <a href="docs/HOW-WE-USED-KIRO.md">cara Kiro dipakai (EN)</a> · <a href="README.md">English</a> · Dibina di Malaysia oleh Aiman Malib · <a href="https://sasateguh.com">Sasa Teguh</a></p>

<p align="center">Video ini dirender pada 3 Disember 2026, pada pembekuan nombor ketiga; kad nomborannya menunjukkan kiraan hari itu, dan sesi Kiro selepasnya ialah sebab repositori menunjukkan lebih banyak.</p>

![Tempah pada skrin 1440 px dengan mod X-ray: label kuning menamakan bahagian rangka (bar atas, tukar bahasa, menu akaun, jadual, navigasi), keperluan spec dan sesi Kiro yang membinanya; panel kiri bawah menyatakan 56 % kod yang dimuat aplikasi ini datang dari rangka](docs/images/tempah-xray-1440.png)

Pejabat kecil di Malaysia, seperti pejabat sekolah, jawatankuasa surau atau syarikat sepuluh orang, bergantung pada beberapa sistem
kecil: siapa menempah dewan, siapa hadir mesyuarat. Setiap satu biasanya dibina dari kosong, dalam satu bahasa, dengan waktu operasi
dan senarai bilik ditulis terus dalam kod. Bila pejabat menukar peraturan, seseorang perlu menukar program.

Rangka ialah bahagian yang dikongsi sistem-sistem itu, dibina sekali: organisasi (penyewa), log masuk, peranan, tetapan dengan nilai
lalai dan had, log audit, teks Bahasa Melayu dan Inggeris, dan kerangka aplikasi yang diutamakan untuk telefon. Dua aplikasi yang
membuat kerja sangat berbeza berdiri di atasnya. **Tempah** menempah bilik dan peralatan pada grid harian dengan kelulusan. **Hadir**
mengambil kehadiran dengan kod berputar di projektor dan daftar masuk dari telefon setiap orang. Aplikasi ketiga, **Pinjam**, dijana
dari rangka oleh Kiro dalam satu sesi yang dirakam. Tekan **X** pada mana-mana skrin dan rangka akan melukis dirinya. Sesiapa sahaja juga boleh membuka salinan peribadi sebuah rumah
hantu, organisasi ketiga pada Tempah yang sama, dengan satu butang; templat yang disalin oleh sesebuah butang datang dari tetapan
(spec demo R12).

Ini penyertaan saya untuk hackathon **Kiroween 2026**, kategori **Skeleton Crew**. Kiro menulis kod produk; bahagian
[pengisytiharan AI](#pengisytiharan-ai) menyatakan siapa membuat apa.

## Enam langkah untuk juri

Tiada pendaftaran dan tiada kata laluan. Setiap pelawat mendapat salinan peribadi sebuah sekolah rekaan. Ia dipadam selepas 24 jam.
Butang tukar bahasa di kanan atas setiap halaman. Langkah yang sama ada dalam teks penyerahan dan pada halaman juri laman Rangka.

1. Buka <https://tempah-rangka.sasateguh.com/ms/masuk?demo=1> dan tekan **Cuba sebagai pentadbir**. Anda mendapat grid harian dengan lima bilik dan satu set projektor.
2. Ketik sel bertanda **Kosong** dan tekan **Sahkan tempahan**. Buka **Kelulusan** dan luluskan satu tempahan yang menunggu. Halaman menyebut "Tempahan diluluskan."
3. Tekan **X**, atau butang X-ray di bar atas. Label kuning menamakan setiap bahagian kongsi, dan satu panel menyatakan 56 % kod yang dimuat aplikasi ini datang dari rangka.
4. Buka <https://hadir-rangka.sasateguh.com/ms/masuk?demo=1> dan tekan **Cuba sebagai pentadbir**. Dalam senarai, ketik **Perhimpunan Mingguan**
   (bertanda **Dibuka**), kemudian **Paparan projektor**. Kod berubah setiap 30 saat. Butang **Buka sesi** di atas senarai
   memulakan sesi baharu yang kosong.
5. Imbas kod QR dengan telefon anda dan tekan **Sertai sesi ini**. Taip kod itu. Kiraan pada projektor naik dari 4/9 ke 5/9.
6. Kembali ke halaman log masuk Tempah dan tekan **Cuba rumah hantu**. Bar atas bertukar ungu dan bilik-biliknya ialah Bilik Cermin, Bilik Keranda dan Lorong Tulang. Rangka yang sama, aplikasi yang sama, penyewa lain.

Sekolah demo mengikut waktu sekolah Malaysia (UTC+8), jadi slot awal hari ini tertulis Tidak boleh ditempah. Jika semua slot hari ini sudah berlalu, grid terbuka pada hari buka berikutnya dan menyatakannya.

| Aplikasi | URL hidup | Apa yang boleh dicuba |
| --- | --- | --- |
| Laman Rangka | <https://rangka.sasateguh.com/ms> | rangka, dua aplikasi, kad demo |
| Tempah (tempahan) | <https://tempah-rangka.sasateguh.com/ms> | pilih slot kosong pada hari bekerja dan tempah; luluskan atau tolak tempahan yang menunggu di Kelulusan; pada halaman log masuk, tekan Cuba rumah hantu untuk salinan peribadi Rumah Hantu Bukit Kabus (Misty Hill Haunted House) |
| Hadir (kehadiran) | <https://hadir-rangka.sasateguh.com/ms> | buka sesi Perhimpunan Mingguan (bertanda Dibuka) dan skrin projektornya: kod berubah ikut pemasa dan kiraan dikemas kini sendiri |

Semua nama dan data dalam demo ialah rekaan. Pendaftaran awam ditutup.

| Skrin projektor Hadir | Tempah dan Hadir pada iPhone 13 |
| --- | --- |
| ![Halaman projektor Hadir: kod enam digit bersaiz besar, bar kemajuan, kiraan hadir dan kod QR dengan alamat daftar masuk](docs/images/hadir-projektor-1440.png) | <img src="docs/images/tempah-iphone13.png" width="200" alt="Paparan hari Tempah pada iPhone 13 dengan navigasi bawah"> <img src="docs/images/hadir-iphone13.png" width="200" alt="Senarai sesi Hadir pada iPhone 13"> |

## Jalankan sendiri

Node 22 dan pnpm 12.9.1. Arahan ini dijalankan dari `git archive` bersih repo ini.

```bash
pnpm install
pnpm seed
export RANGKA_DEMO_RAHSIA=$(node -e "console.log(require('crypto').randomBytes(24).toString('hex'))")
pnpm demo:set-semula
BETTER_AUTH_URL=http://localhost:3101 pnpm --filter @rangka/tempah dev
```

Kemudian buka <http://localhost:3101/ms/masuk> dan tekan "Cuba sebagai pentadbir". Hadir berjalan pada port 3102. Aplikasi baharu:
`pnpm rangka baharu <nama>`. Butiran lanjut dalam [CONTRIBUTING.md](CONTRIBUTING.md) (Inggeris).

## Guna untuk pejabat sendiri

Belum ada arahan untuk mencipta organisasi. Pejabat bermula dari fail benih, sama seperti sekolah demo:

1. `packages/teras/benih.json`: letak nama dan tajuk pejabat dalam organisasi pertama, staf (nama, e-mel, peranan `pentadbir`,
   `staf` atau `pengguna`) dalam `ahli`, dan kata laluan log masuk mereka semua dalam `kataLaluanDemo`. Kekalkan `slug`, kerana Hadir dan
   set semula demo mencari organisasi itu dengannya.
2. `apps/tempah/benih.json`: bilik dalam `sumber`, `tempahan` kosong. Setiap e-mel dalam fail ini dan dalam `apps/hadir/benih.json`
   mesti salah seorang staf, dan Hadir perlukan sekurang-kurangnya satu sesi contoh.
3. `pnpm seed`, jalankan Tempah seperti di atas (tanpa pemboleh ubah demo), log masuk di `/ms/masuk` dan buka `/ms/o/<slug>`.

Disemak dari `git archive` bersih pada 1 Disember 2026: pejabat rekaan dengan satu bilik ditanam dengan kod keluar 0 dan pentadbirnya
nampak bilik itu dalam Tempah. Organisasi demo bengkel dan rumah hantu masih ditanam di sebelah pejabat anda. Sesiapa sahaja boleh membuka salinan peribadi rumah
hantu dengan satu butang pada halaman log masuk Tempah, dan templat butang itu datang dari tetapan (spec demo R12).

## Ujian

Diukur pada 4 Disember 2026 atas komit `b9ac1a1` (gerbang di Depot CI, `bash scripts/gerbang-ujian.sh`): lint, semakan jenis dan **2,999 ujian vitest dalam 275 fail
lulus**; semakan mesej BM/EN 0 masalah. Ada 45 fail ujian sifat (fast-check) dan 38 skrip ujian pelayar WebKit (iPhone 13, 320 px,
1440 px, BM dan EN). Ujian sifat menemui pepijat sebenar, contohnya tempahan merentas pertukaran waktu musim panas yang diterima walaupun
slotnya tidak wujud (keputusan D27). Setiap nombor datang dari `node scripts/angka.mjs --md` atau dari larian yang dinamakan.

## Had dan nota jujur

- Kod kehadiran ialah kod berputar biasa. Orang dalam bilik boleh membacakannya kepada kawan di luar. Hadir tidak menyemak lokasi atau
  peranti, dengan sengaja.
- Pinjam tidak dideploy. Ia wujud untuk menunjukkan aplikasi ketiga yang dijana dari rangka.
- Tiada sekolah yang memakai Rangka hari ini. Sekolah dalam demo ialah rekaan.
- Git menunjukkan akaun saya pada setiap komit kerana saluran binaan mengkomit kerja Kiro. Siapa menulis apa ada dalam log sesi.

## Pengisytiharan AI

Kiro menulis kod produk melalui Kiro CLI dengan model `auto` dan `claude-haiku-4.5`, dan untuk satu modul, Task Runner Kiro Crew.
Claude Code berjalan dalam saluran automatik di pelayan saya. Ia menulis prompt tugasan, menyemak setiap perubahan,
menjalankan ujian dan membuat pembaikan kecil yang disenaraikan dalam log sesi. Ia juga menderaf README ini dan dokumen lain dalam repo
ini daripada log dan keputusan ujian repo. Ia juga menderaf spec pertama, yang dijana semula oleh Kiro daripada kod pada 1 Dis 2026
(sesi `J3-1`). Narasi video demo ialah klon suara AI suara saya sendiri yang dibuat dengan ElevenLabs, dinyatakan pada kad penutup video.
Pembahagian Kiro / Claude Code dikira dalam [docs/kiro/bahagian-kiro.md](docs/kiro/bahagian-kiro.md). Semua nama dan data dalam demo
ialah rekaan. Log: `docs/kiro/sesi/` (224 log), kredit: `docs/kiro/kredit.tsv`.

## Lesen

[MIT](LICENSE). Hak cipta (c) 2026 Sasa Teguh.

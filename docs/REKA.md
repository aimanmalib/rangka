# REKA — taklimat reka bentuk Rangka

Tahap: **pameran** (Reka bentuk = 20% markah juri). Arah visual BELUM diluluskan pemilik — P1 mencadangkan, pemilik melihat
tangkapan skrin dan memilih konsep (K1/K2/K3). Token di bawah = sumber tunggal; `packages/ui` (P4) menyalinnya ke CSS custom properties.

## Subjek, penonton, tugas utama
- **Subjek:** sistem kecil harian sekolah dan perniagaan kecil Malaysia — bilik, kelas, syif, borang, kelulusan.
- **Penonton:** guru penyelaras / pemilik kedai (pentadbir) dan guru, murid, pekerja (pengguna harian, telefon, < 30 s satu tugas).
  Juri Kiroween (pembangun) melihat desktop + video.
- **Tugas utama skrin:** buat SATU benda dengan cepat (tempah slot / tanda hadir); pentadbir tukar tetapan tanpa kod.

## Idea: "rangka yang kelihatan"
Nama produk = *rangka* (skeleton). Kategori = Skeleton Crew. Jadi **perkara yang diingati** ialah: rangka (bahagian yang dikongsi
semua aplikasi) **ditandakan dengan garis ukur pensel kuning** — seperti lukisan pelan arkitek/tukang — di sempadan antara rangka dan
aplikasi. Juri nampak terus apa yang dikongsi dan apa yang khusus. Hanya SATU tempat berani ini; selebihnya tenang dan berdisiplin.
- Garis ukur = garis 1 px `--pensel` + hujung tanda (tick) + label kecil huruf biasa (bukan huruf besar semua), cth "rangka · navigasi".
  Dipakai pada lakaran konsep + laman rangka (`apps/laman`) + mod "tunjuk rangka" dalam aplikasi (togol, lalai mati untuk pengguna).
- Bahan dunia sekolah Malaysia: papan hitam hijau, kapur, pensel kuning, dakwat semak merah, kertas buku latihan bergaris.
  Diterjemah secara moden — BUKAN tekstur kertas, BUKAN fon tulisan tangan.

## Token
| Nama | Hex | Peranan |
|---|---|---|
| `--kapur` | `#F3F5F2` | latar halaman (putih kapur sejuk — bukan krim) |
| `--papan` | `#1F3A33` | hijau papan hitam: kerangka (bar atas/navigasi), butang utama, permukaan gelap |
| `--dakwat` | `#14202B` | teks utama |
| `--pensel` | `#F2B705` | kuning pensel: garis ukur rangka, sorotan pilihan, fokus (atas gelap) |
| `--semak` | `#C8372D` | merah semak: konflik/ralat/tolak sahaja |
| `--garis` | `#C9D3CE` | garis pemisah, sempadan input |
| `--lembut` | `#5B6B66` | teks sekunder (kontras ≥ 4.5:1 atas `--kapur`) |
| `--hijau-ok` | `#2E7D4F` | berjaya/hadir/diluluskan |
| `--kertas` | `#FFFFFF` | permukaan panel dan input atas `--kapur` (ditambah P3) |

- **Taip:** `Bricolage Grotesque` (tajuk, nombor besar, 600–800, lebar sedikit) + `Atkinson Hyperlegible` (badan, borang, jadual —
  dibina untuk kebolehbacaan; sesuai murid/guru). Skala 1.25: 13 · 16 · 20 · 25 · 31 · 39 · 49 px. Badan 16 px, baris 1.5, ≤ 72 aksara.
- **Ruang:** grid 8 px; jejari 6 px untuk input/butang, 12 px untuk panel, 0 untuk bar kerangka (bukan satu jejari untuk semua).
- **Bayang:** satu sahaja, untuk lapisan terapung (dialog/menu): `0 12px 32px -12px rgb(20 32 43 / .35)`. Panel biasa = sempadan, bukan bayang.
- **Gerak:** satu momen: bila halaman dimuat, garis ukur rangka "dilukis" (stroke-dashoffset, 600 ms) sekali. Lain = jawapan kepada
  tindakan (slot dipilih, kod disahkan). `prefers-reduced-motion` = tiada animasi.

## Reka letak
- **Telefon (utama):** bar atas rangka (logo + nama organisasi + togol BM/EN), kandungan aplikasi, bar navigasi bawah rangka (4 item).
  Satu tindakan utama melekat di bawah (di atas navigasi) bila ada.
- **Desktop ≥ 1024 px:** navigasi rangka menjadi lajur kiri 240 px; kandungan aplikasi maks 960 px, rata kiri.
- Rata kiri di mana-mana; nombor dalam jadual rata kanan, `font-variant-numeric: tabular-nums`.

## Larangan (selain ~/CLAUDE.md)
- Tiada `backdrop-filter`, `filter: blur`, kaca, gradien hiasan, latar krim + aksen terakota, kad seragam dengan bayang kelabu sama.
- Tiada label HURUF BESAR SEMUA, tiada "eyebrow" atas setiap tajuk, tiada `→` pada setiap butang, tiada nombor 01/02/03 hiasan.
- Tiada emoji sebagai ikon (SVG garis 1.75 px). Tiada teks tertanam dalam kod produk — fail mesej BM/EN (lakaran statik dikecualikan).
- `scrollWidth <= clientWidth` pada 320 px; sasaran sentuh ≥ 44 px; fokus papan kekunci kelihatan (cincin `--pensel` 2 px + ruang 2 px,
  satu lapis).

## Tiga konsep (P1) — rangka sama, aplikasi berbeza
| Konsep | Folder | Aplikasi A | Aplikasi B |
|---|---|---|---|
| **K1 (cadangan)** | `konsep/k1/` | Tempah — grid slot bilik × masa, konflik merah semak | Hadir — kod putar besar + kiraan hadir langsung |
| K2 | `konsep/k2/` | Aduan — senarai aduan + foto + status | Cuti — permohonan + rantai kelulusan berlapis |
| K3 | `konsep/k3/` | Giliran — nombor giliran besar (paparan TV) | Temujanji — slot servis harian |

**Cadangan: K1.** Dua bentuk data yang paling berbeza (sumber × masa lawan orang × sesi) = bukti Skeleton Crew paling jelas, dan
kedua-duanya masalah sebenar sekolah + SME. K3 Giliran perlukan masa nyata (risiko jadual); K2 = dua aliran "borang → kelulusan"
yang hampir sama bentuknya (kepelbagaian lemah).

Data dalam lakaran = rekaan (organisasi "SK Taman Seri Cempaka", "Bengkel Jaya Motor" — tiada orang/tempat sebenar).
Tangkapan: `~/portal/uploads/rangka-konsep-k{1,2,3}-{telefon,telefon-b,desktop}.png` (WebKit iPhone 13 skrin atas + aplikasi B, 1440 px halaman penuh).

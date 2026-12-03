# Skrip narasi — Kiroween 2026

> Templat seragam (D36, D86). Piawai **V2** (`~/hackathon/docs/PENANDA-ARAS-ENTRI.md`): video entri BERSUARA. Lalai = **suara klon
> pemilik** (ElevenLabs, EN) dari baris di bawah, DIISYTIHAR pada kad akhir dan bahagian "Use of AI" — dibenarkan kecuali
> `POLISI-AI.md` keputusan 3 melarang suara sintetik. Bila dilarang: **peserta** membaca baris yang sama (langkah di bawah).
> Pengukuran audio akhir = piawai V3–V6; kaedah filem = V9 (`~/bifrost-meter-video-baru/README.md`).

## Suara klon (lalai)

Baris di bawah = skrip suara (`sari` + `baca`) untuk alat suara klon pemilik; masa mula = masa kapsyen. Selepas render: ukur V3–V5
dengan `python3 ~/hackathon/semak_hantar.py 2026-kiroween-2026` (`hantar.json` `"piawai": 2`, `video[].suara: true`).

## Bila suara sintetik dilarang — peserta membaca

Baca baris di bawah ke perakam suara telefon di bilik senyap, satu ambilan, rentak tenang (tersasul tidak mengapa — ulang baris itu).
Hantar fail audio ke Telegram bot dengan perkataan `narasi 2026-kiroween-2026` (disimpan sebagai fail narasi, bukan arahan), atau ke FILE DROP.
Pembantu kod meletakkannya di bawah video dan memulangkan fail akhir.

Setiap baris bermula pada masa kapsyennya muncul (dari fail `.srt` video semasa). Bila video dirakam semula, kemas jadual ini dari
fail sari kata baharu.

## Baris

Dijana dari `video/skrip.json` (v3, 3 Dis 2026) dengan masa mula = `garis.json` `suara` (sama dengan sari kata `rangka-video-v3.srt`); angka = `docs/kiro/angka-beku.md` (pembekuan ketiga). Suara klon = `vp suara docs/hantar/video`. Skrip v1 (draf P15, 21 Nov) dan v2 (J6, 1 Dis) = sejarah git; fail `rangka-video-akhir.mp4` (v1) dan `rangka-video-v2.mp4` kekal sandaran sahaja.

| Mula | Baca ini |
|---|---|
| 0:00.4 | This is a room booking app for a school office. Press X, and it shows its skeleton. |
| 0:07.4 | A school office in Malaysia runs on small systems like this one. Who booked the hall. Who came to the meeting. There are 10,238 government schools, and each of these systems usually gets built from nothing. |
| 0:20.0 | So the shared part is built once. It is called Rangka, and two different apps sit on it. |
| 0:26.4 | Tempah books rooms. A teacher picks two slots on her phone and books with one button. |
| 0:31.8 | If someone took the slot first, the cells turn red and say so. The database refuses the overlap too. |
| 0:38.0 | An admin approves it. |
| 0:41.2 | Hadir takes attendance. The code on the projector changes every 30 seconds. People type it on their phones, and the count goes up by itself. |
| 0:52.0 | Press X on any screen. Each yellow label names the skeleton part, the spec requirement behind it, and the Kiro session that built it, with its cost. Counted by imports, Tempah is 56% skeleton and Hadir 48%. |
| 1:06.8 | The office changes the rules, not the code. The same code runs a school, a workshop and a haunted house. |
| 1:14.6 | Same skeleton, another tenant. One button gives you your own haunted house. |
| 1:21.6 | Kiro wrote the product code from five specs. On my server, Kiro CLI works through the spec tasks, and a hook checks every file it writes. |
| 1:30.4 | Here it makes a third app from one command. The real run took 8 minutes and 5.73 credits. |
| 1:39.4 | These are real files from the repo: a correctness property in a spec, and the hook that runs after every write. |
| 1:46.4 | Five specs. Forty-eight correctness properties. Two hundred and nineteen session logs, all counted from the repo by a script. |
| 1:56.0 | Rangka. One skeleton, two apps, and room for a third app. |

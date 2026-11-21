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

Dijana dari `video/skrip.json` + `video/garis.json` (draf P15, 21 Nov 2026). Suara klon = `vp suara docs/hantar/video`.

| Mula | Baca ini |
|---|---|
| 0:00.5 | Every small system I build starts with the same five parts: sign-in, roles, Malay and English, a settings screen, and an audit log. |
| 0:10.6 | This is Tempah, for booking rooms. A teacher picks two slots on her phone, adds a title, and books with one button. |
| 0:18.4 | If someone took the slot first, the cells turn red and say so. The database refuses the overlap too. |
| 0:25.2 | An admin approves it from the approvals tab. |
| 0:30.6 | This is Hadir, for attendance. The code on the projector changes every 30 seconds. People type it on their phones, and the count goes up by itself. |
| 0:43.0 | Press X on any screen. Yellow lines mark what the skeleton provides, with the requirement and the Kiro session that built each part. Counted by imports, Tempah is 57% skeleton, and Hadir 48%. |
| 0:59.0 | Each app has a settings screen, so the office changes hours, slots and approvals without code. The same skeleton runs a school, a workshop and a haunted house. |
| 1:11.6 | A third app, from one command. Kiro read the steering, read the spec through our own MCP server, ran the generator and wrote the first screen. A hook checked every file it wrote. |
| 1:22.0 | The real run took 8 minutes and 5.73 credits. Here it is, sped up. |
| 1:50.8 | Kiro wrote the product code from five specs, with a property test for every correctness property. Every session is in the repo, with its prompt, its time and its cost. |
| 2:15.0 | Rangka. One skeleton, two apps, and room for a third. |

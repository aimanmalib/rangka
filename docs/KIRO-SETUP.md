# Kiro CLI — persediaan (Rangka)

Kod produk Rangka (`apps/`, `packages/`, `konsep/`) dijana melalui **Kiro CLI** memakai **akaun Kiro pemilik** (D2).
Fail ini = cara pasang, log masuk, menjalankan, dan larangan.

## Pasang (pengguna `claude`, hos)
- Arahan: `curl -fsSL https://cli.kiro.dev/install -o /tmp/kiro-pasang/install.sh && bash /tmp/kiro-pasang/install.sh --no-modify-path`
  (skrip dimuat turun dan dibaca dahulu, tidak dipaip terus ke bash; ia mengesahkan checksum pakej sendiri).
- Lokasi: `~/.local/bin/kiro-cli`, `kiro-cli-chat`, `kiro-cli-term`. Data/kelayakan: `~/.local/share/kiro-cli/` (di luar repo).
- **Versi dipin: `kiro-cli 2.37.0`** (dipasang 1 Nov 2026, P0). Naik taraf hanya dengan keputusan baharu dalam `02-DECISIONS.md`:
  `bash install.sh --version <v> --force`. Undur = pasang semula `--version 2.37.0 --force`.
- Skrip autopilot memanggil `~/.local/bin/kiro-cli` dengan laluan penuh (cron PATH = `/usr/bin:/bin`).

## Log masuk (pemilik, sekali — baris P0b PELAN)
1. SSH (Termius) ke hos → `bash ~/rangka/scripts/kiro-masuk.sh`
2. Ia menjalankan `kiro-cli login --use-device-flow`: pilih kaedah akaun anda, buka URL yang dicetak di telefon, masukkan kod, log masuk.
3. Skrip mengesahkan dengan `kiro-cli whoami` dan mencatat `~/ops/kiro-rangka/masuk.log` (tiada token dicetak/disimpan dalam repo).
- **Sandaran (headless):** `bash ~/rangka/scripts/kiro-masuk.sh --kunci` → tampal `KIRO_API_KEY` (dari akaun Kiro anda) → disimpan
  `~/ops/kiro-rangka/kiro.env` (0600, folder 0700). Pembina memuatkannya (`set -a; . ~/ops/kiro-rangka/kiro.env`) hanya bila
  `whoami` tanpa kunci gagal. Kunci itu TIDAK pernah dikomit (gerbang menolak `KIRO_API_KEY=<nilai>`).
- Semak: `bash ~/rangka/scripts/kiro-masuk.sh --semak`.
- Kredit Kiroween (4,000 kredit, pengesahan Didit IC + wajah) ditebus pada **akaun yang sama**. Mohon sebelum **2 Dis 2026 04:00 MYT**.

## Menjalankan Kiro (pembina)
```bash
cd ~/rangka
~/.local/bin/kiro-cli chat --no-interactive --trust-tools=fs_read,fs_write,execute_bash "<prompt>"
```
- Satu tugasan spec setiap panggilan; prompt merujuk `.kiro/specs/<modul>/tasks.md` + steering `.kiro/steering/`.
- `--trust-tools` disenarai sempit (bukan `--trust-all-tools`). Tambah `--agent rangka` selepas P4 (ejen `.kiro/agents/rangka.json`).
- Setiap sesi dilog: `docs/kiro/sesi/<P>-<n>-<topik>.md` (prompt penuh, ringkasan output, fail disentuh, masa mula/tamat).
- ID sesi dalam log = `scripts/kiro-sesi.sh "Task <P>-<n>"` SEBELUM `/usage` (panggilan `/usage` mencipta stub `subagent` kosong 0 bait yang lebih baharu — jangan petik stub itu).
- Kredit: `docs/kiro/kredit.tsv` — satu baris setiap potongan (tarikh, potongan, kredit dipakai, baki; dari `/usage` atau papan Kiro).

## Larangan
- Only the owner's own Kiro account is used.
- Jangan pakai kredit Kiro ini untuk projek lain.
- Kiro gagal log masuk / kredit habis / CLI rosak → potongan TERSEKAT; pembina tidak menulis kod produk sendiri sebagai ganti.
- Jangan komit `~/.local/share/kiro-cli/*`, `kiro.env`, atau output `whoami` yang mengandungi token.

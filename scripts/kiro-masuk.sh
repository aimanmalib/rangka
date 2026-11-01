#!/usr/bin/env bash
# Log masuk Kiro CLI dengan akaun Kiro PEMILIK (satu arahan, dari SSH/Termius). Lihat docs/KIRO-SETUP.md.
#   bash ~/rangka/scripts/kiro-masuk.sh            → device flow: buka URL + kod yang dicetak di telefon, log masuk
#   bash ~/rangka/scripts/kiro-masuk.sh --kunci    → sandaran: tampal KIRO_API_KEY (disimpan ~/ops/kiro-rangka/kiro.env, 0600)
#   bash ~/rangka/scripts/kiro-masuk.sh --semak    → cetak status log masuk sahaja
# Tidak menulis apa-apa ke dalam repo (tree mesti kekal bersih untuk autopilot). Tiada token dicetak.
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
KIRO="$(command -v kiro-cli || true)"
DIR="$HOME/ops/kiro-rangka"
ENV="$DIR/kiro.env"
LOG="$DIR/masuk.log"

[ -n "$KIRO" ] || { echo "kiro-cli belum dipasang. Lihat docs/KIRO-SETUP.md (bahagian Pasang)."; exit 1; }
install -d -m 700 "$DIR"

status() {  # cetak status; rc 0 = sudah log masuk
  local s
  if [ -f "$ENV" ]; then set -a; . "$ENV"; set +a; fi
  s="$(timeout 30 "$KIRO" whoami 2>&1 || true)"
  echo "$s" | sed -E 's/(token|key)[^ ]*/\1=***/Ig'
  ! grep -qiE 'not logged in|error' <<<"$s"
}

case "${1:-}" in
  --semak) status; exit $? ;;
  --kunci)
    echo "Tampal KIRO_API_KEY (tidak dipapar), kemudian Enter:"
    read -rs kunci; echo
    [ -n "$kunci" ] || { echo "Kosong — dibatalkan."; exit 1; }
    umask 077; printf 'KIRO_API_KEY=%s\n' "$kunci" >"$ENV"; chmod 600 "$ENV"; unset kunci
    ;;
  "")
    if status >/dev/null 2>&1; then echo "Sudah log masuk:"; status; exit 0; fi
    echo "Log masuk akaun Kiro ANDA (bukan akaun lain). Buka URL yang dicetak di telefon, masukkan kodnya, log masuk."
    "$KIRO" login --use-device-flow
    ;;
  *) sed -n '2,6p' "$0"; exit 2 ;;
esac

if status; then
  echo "$(date -u +%FT%TZ) log masuk OK (${1:-device-flow})" >>"$LOG"
  echo "SIAP — autopilot akan meneruskan sendiri."
else
  echo "$(date -u +%FT%TZ) log masuk GAGAL (${1:-device-flow})" >>"$LOG"
  echo "Belum berjaya. Cuba semula, atau guna: bash ~/rangka/scripts/kiro-masuk.sh --kunci"; exit 1
fi

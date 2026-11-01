#!/usr/bin/env bash
# Log masuk Kiro CLI dengan akaun Kiro PEMILIK (satu arahan, dari SSH/Termius). Lihat docs/KIRO-SETUP.md.
#   bash ~/rangka/scripts/kiro-masuk.sh            → akaun GITHUB/Google (lalai): URL app.kiro.dev dicetak; log masuk di telefon,
#                                                    salin alamat localhost:3128/... yang GAGAL dimuat, tampal di sini (diukur 1 Nov 2026)
#   bash ~/rangka/scripts/kiro-masuk.sh --builder  → device flow AWS (Builder ID SAHAJA — akaun GitHub = akaun Kiro LAIN, jangan)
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
  --builder)
    if status >/dev/null 2>&1; then echo "Sudah log masuk:"; status; exit 0; fi
    echo "Builder ID sahaja. Buka URL yang dicetak di telefon, masukkan kodnya, log masuk."
    "$KIRO" login --use-device-flow
    ;;
  "")
    # kiro-cli 2.37: dalam SSH ia memaksa device flow AWS (Builder ID sahaja; --social tiada). Tanpa SSH_* + BROWSER penangkap,
    # ia memakai aliran pelayar app.kiro.dev (pilih GitHub) dengan callback http://localhost:3128 → pemilik tampal alamat itu, kita curl.
    if status >/dev/null 2>&1; then echo "Sudah log masuk:"; status; exit 0; fi
    T="$(mktemp -d)"; trap 'kill "${KP:-0}" 2>/dev/null; rm -rf "$T"' EXIT
    printf '#!/bin/sh\necho "$1" > %s/url\n' "$T" > "$T/b.sh"; chmod +x "$T/b.sh"
    env -u SSH_CLIENT -u SSH_CONNECTION -u SSH_TTY DISPLAY=:0 BROWSER="$T/b.sh" \
      script -qfc "$KIRO login --license free" /dev/null </dev/null >/dev/null 2>&1 & KP=$!
    for _ in $(seq 30); do [ -s "$T/url" ] && break; sleep 1; done
    [ -s "$T/url" ] || { echo "URL log masuk tidak muncul. Cuba: bash $0 --builder (hanya jika akaun anda Builder ID)"; exit 1; }
    echo; echo "1) Buka di telefon, pilih GitHub, log masuk:"; echo; cat "$T/url"; echo
    echo "2) Halaman localhost:3128/... akan GAGAL dimuat (normal). Salin SELURUH alamatnya dan tampal di sini, Enter:"
    read -r cb
    case "$cb" in *localhost:3128/oauth/callback*code=*) ;; *) echo "Bukan alamat callback localhost:3128 — dibatalkan."; exit 1 ;; esac
    cb="http://${cb#http://}"; curl -s -m 30 -o /dev/null "$cb"; sleep 5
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

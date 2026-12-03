#!/usr/bin/env bash
# Uptime check for the live URLs. Cron: */5 * * * * (see deploy/README.md).
# Semakan masa hidup. Amaran hanya bila keadaan BERUBAH dan selepas 2 kegagalan berturut.
set -euo pipefail

# --- tunables / tetapan ---
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
URLS_FAIL="${URLS_FAIL:-$DIR/urls.txt}"
STATE_DIR="${STATE_DIR:-$HOME/.config/rangka}"
NOTIFY="${NOTIFY:-$HOME/bin/notify.sh}"
HINGGA="${HINGGA:-2027-02-10}"   # last day to check (UTC): judging ends 29 Jan 2027, winners about 3 Feb / hari terakhir
PENANDA="${PENANDA:-<title>[^<]*(Rangka|Tempah|Hadir)}" # a 200 page without this title (an error page) counts as down
CURL_MASA="${CURL_MASA:-25}"
GAGAL_AMARAN="${GAGAL_AMARAN:-2}" # failures in a row before alerting
STATE_FAIL="$STATE_DIR/uptime-state"

# Judging window over: stop quietly. / Tempoh penilaian tamat.
if [[ "$(date -u +%F)" > "$HINGGA" ]]; then
  echo "uptime: past $HINGGA, judging window ended, not checking"
  exit 0
fi

mkdir -p "$STATE_DIR"
keadaan=up; gagal=0
if [[ -f "$STATE_FAIL" ]]; then
  read -r keadaan gagal < "$STATE_FAIL" || true
  [[ "$keadaan" == up || "$keadaan" == down ]] || keadaan=up
  [[ "$gagal" =~ ^[0-9]+$ ]] || gagal=0
fi

# Check every URL; non-200 = down. / Semak setiap URL; bukan 200 = turun.
bermasalah=""
if [[ -f "$URLS_FAIL" ]]; then
  while IFS= read -r url; do
    url="${url%$'\r'}"
    [[ -z "${url//[[:space:]]/}" || "$url" == \#* ]] && continue
    badan="$(mktemp)"
    kod="$(curl -s -o "$badan" -w '%{http_code}' -A 'Mozilla/5.0 (rangka-uptime)' -m "$CURL_MASA" "$url" 2>/dev/null || true)"
    [[ "$kod" =~ ^[0-9]{3}$ ]] || kod=000
    # HTTP 200 alone is not proof the app works: the page must carry its own title (house lesson PL-148).
    if [[ "$kod" == 200 ]] && ! grep -qE "$PENANDA" "$badan"; then kod=200-tiada-tajuk; fi
    rm -f "$badan"
    [[ "$kod" == 200 ]] || bermasalah+="${bermasalah:+ }$url=$kod"
  done < "$URLS_FAIL"
fi

if [[ -z "$bermasalah" ]]; then
  # Recovery alert only if we had alerted (down for >= GAGAL_AMARAN checks).
  if [[ "$keadaan" == down ]] && ((gagal >= GAGAL_AMARAN)); then
    "$NOTIFY" "✅ Rangka back up" info || true
  fi
  echo "up 0" > "$STATE_FAIL"
else
  gagal=$((gagal + 1))
  [[ "$keadaan" == down ]] || gagal=1
  echo "down $gagal" > "$STATE_FAIL"
  if ((gagal == GAGAL_AMARAN)); then
    "$NOTIFY" "🟡 Rangka (Kiroween entry) DOWN — $bermasalah · judges cannot open the demo · run deploy/deploy.sh --apl <app> --status" warn || true
  fi
fi

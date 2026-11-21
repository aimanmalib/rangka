#!/usr/bin/env bash
# Nightly demo reset for every app with DEMO=1. Cron: see deploy/README.md.
# Set semula demo setiap malam untuk setiap apl DEMO=1.
# No `set -e`: one app failing must not skip the next. / Tiada `set -e`.
set -uo pipefail

# --- tunables / tetapan ---
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APL_DIR="${APL_DIR:-$DIR}"
STATE_DIR="${STATE_DIR:-$HOME/.config/rangka}"
NOTIFY="${NOTIFY:-$HOME/bin/notify.sh}"
ALAT_SET_SEMULA="${ALAT_SET_SEMULA:-/app/alat/demo-set-semula.mjs}"
LOG="${LOG:-$STATE_DIR/demo-set-semula.log}"

mkdir -p "$STATE_DIR"
gagal=0

amaran() { "$NOTIFY" "$1" warn || true; }

# One app, runs in a subshell so sourcing its env file cannot leak.
# Satu apl dalam subshell. Prints "<app> <rc> <last line>" on stdout.
satu_apl() { # $1 = env file
  local DEMO=0 APL="" KONTENA="" jalan out rc=0 akhir
  # shellcheck source=/dev/null
  source "$1"
  [[ "${DEMO:-0}" == 1 ]] || return 0   # prints nothing = skipped / tiada output = langkau
  jalan="$(docker inspect -f '{{.State.Running}}' "$KONTENA" 2>/dev/null || true)"
  if [[ "$jalan" != true ]]; then
    printf '%s stopped container not running\n' "$APL"
    return 0
  fi
  if ! docker exec "$KONTENA" sh -c 'f="${RANGKA_DB_URL#file:}"; [ -f "$f" ] || : > "$f"' >/dev/null 2>&1; then
    printf '%s 1 could not create DB file\n' "$APL"
    return 0
  fi
  out="$(docker exec "$KONTENA" node "$ALAT_SET_SEMULA" 2>&1)" || rc=$?
  akhir="$(printf '%s\n' "$out" | tail -n 1 | tr -d '\r')"
  printf '%s %s %s\n' "$APL" "$rc" "$akhir"
}

shopt -s nullglob
for fail in "$APL_DIR"/apl.env "$APL_DIR"/apl.*.env; do
  [[ -f "$fail" ]] || continue
  hasil="$(satu_apl "$fail")"
  [[ -n "$hasil" ]] || continue
  read -r apl rc akhir <<< "$hasil"
  printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$hasil" >> "$LOG"
  if [[ "$rc" != 0 ]]; then
    gagal=1
    if [[ "$rc" == stopped ]]; then
      sebab="container rangka-$apl is not running"
    else
      sebab="reset exited with rc $rc"
    fi
    amaran "🟡 Rangka demo reset FAILED for $apl: $sebab · judges' demo keeps old visitor tenants / demo may be broken · run: deploy/deploy.sh --apl $apl --status, then: docker exec rangka-$apl node /app/alat/demo-set-semula.mjs"
  fi
done

exit "$gagal"

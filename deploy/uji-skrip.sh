#!/usr/bin/env bash
# Offline test of demo-set-semula.sh and uptime.sh with fake docker, curl, notify.
# Ujian luar talian: docker, curl dan notify palsu. Tiada rangkaian, tiada Docker sebenar.
set -uo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
BIN="$T/bin"; F="$T/fake"; APL="$T/apl"
mkdir -p "$BIN" "$F" "$APL" "$T/state"

# --- fakes ---
cat > "$BIN/docker" <<'EOF'
#!/usr/bin/env bash
# $FAKE_DIR/stopped.<name> = stopped; $FAKE_DIR/rc.<name> = reset exit code.
case "$1" in
  inspect) if [[ -e "$FAKE_DIR/stopped.${@: -1}" ]]; then echo false; else echo true; fi ;;
  exec)
    name="$2"; shift 2
    if [[ "$1" == sh ]]; then exit 0; fi
    echo "demo reset line 1"; echo "tenan dipadam: 0"
    rc=0; [[ -f "$FAKE_DIR/rc.$name" ]] && rc="$(cat "$FAKE_DIR/rc.$name")"
    exit "$rc" ;;
esac
EOF
cat > "$BIN/curl" <<'EOF'
#!/usr/bin/env bash
echo x >> "$FAKE_DIR/curl.log"
keluar=""; while [[ $# -gt 0 ]]; do [[ "$1" == -o ]] && keluar="$2"; shift; done
if [[ -n "$keluar" && "$keluar" != /dev/null ]]; then
  if [[ -f "$FAKE_DIR/badan" ]]; then cat "$FAKE_DIR/badan" > "$keluar"; else echo '<html><title>Rangka: one skeleton</title></html>' > "$keluar"; fi
fi
if [[ -f "$FAKE_DIR/code" ]]; then cat "$FAKE_DIR/code"; else printf 200; fi
EOF
cat > "$BIN/notify.sh" <<'EOF'
#!/usr/bin/env bash
printf '%s|%s\n' "${2:-}" "$1" >> "$FAKE_DIR/notify.log"
EOF
chmod +x "$BIN"/*
export FAKE_DIR="$F" PATH="$BIN:$PATH" STATE_DIR="$T/state" NOTIFY="$BIN/notify.sh"
export URLS_FAIL="$T/urls.txt"
printf '# comment\n\nhttps://one.example/en\nhttps://two.example/en\n' > "$URLS_FAIL"

jumlah=0; lulus=0
semak() { # $1 = name, $2 = condition result (0 = ok)
  jumlah=$((jumlah + 1))
  if [[ "$2" == 0 ]]; then lulus=$((lulus + 1)); else echo "FAIL: $1" >&2; fi
}
periksa() { # $1 = name, rest = test command; passes its exit status to semak
  local nama="$1"; shift
  if "$@"; then semak "$nama" 0; else semak "$nama" 1; fi
}
sama() { [[ "$1" == "$2" ]]; } # sama <a> <b>: string equality as a command
baris() { [[ -f "$1" ]] && wc -l < "$1" | tr -d ' ' || echo 0; }
ulang() { rm -f "$F/notify.log" "$F/curl.log"; }

# --- uptime ---
export HINGGA=2999-01-01
echo 503 > "$F/code"
bash "$DIR/uptime.sh" >/dev/null 2>&1
periksa "uptime: 1st failure, no alert" sama "$(baris "$F/notify.log")" 0
bash "$DIR/uptime.sh" >/dev/null 2>&1
if [[ "$(baris "$F/notify.log")" == 1 ]] && grep -q '^warn|' "$F/notify.log"; then
  semak "uptime: 2nd failure, one warn" 0
else
  semak "uptime: 2nd failure, one warn" 1
fi
periksa "uptime: alert names url=code" grep -q 'https://one.example/en=503' "$F/notify.log"
bash "$DIR/uptime.sh" >/dev/null 2>&1
periksa "uptime: 3rd failure, no new alert" sama "$(baris "$F/notify.log")" 1
echo 200 > "$F/code"
bash "$DIR/uptime.sh" >/dev/null 2>&1
if [[ "$(baris "$F/notify.log")" == 2 ]] && tail -n 1 "$F/notify.log" | grep -q '^info|'; then
  semak "uptime: recovery, one info" 0
else
  semak "uptime: recovery, one info" 1
fi
ulang
# 200 with an error page (no app title) = down; with the title again = up
ulang; rm -f "$F/code"; echo "up 0" > "$T/state/uptime-state"
echo '<html><title>500: Internal Server Error</title></html>' > "$F/badan"
bash "$DIR/uptime.sh" >/dev/null 2>&1; bash "$DIR/uptime.sh" >/dev/null 2>&1
periksa "uptime: 200 without the app title = down, one warn" grep -q '=200-tiada-tajuk' "$F/notify.log"
rm -f "$F/badan"; ulang
bash "$DIR/uptime.sh" >/dev/null 2>&1
periksa "uptime: title back = up again" grep -q '^up 0$' "$T/state/uptime-state"
ulang
HINGGA=2000-01-01 bash "$DIR/uptime.sh" >/dev/null 2>&1; rc=$?
if [[ "$rc" == 0 && ! -e "$F/curl.log" ]]; then
  semak "uptime: past HINGGA, no curl, exit 0" 0
else
  semak "uptime: past HINGGA, no curl, exit 0" 1
fi

# --- reset ---
printf 'APL=laman\nKONTENA=rangka-laman\nDEMO=0\n' > "$APL/apl.env"
printf 'APL=alfa\nKONTENA=rangka-alfa\nDEMO=1\n' > "$APL/apl.alfa.env"
printf 'APL=beta\nKONTENA=rangka-beta\nDEMO=1\n' > "$APL/apl.beta.env"
export APL_DIR="$APL"
ulang; echo 1 > "$F/rc.rangka-beta"
bash "$DIR/demo-set-semula.sh" >/dev/null 2>&1; rc=$?
periksa "reset: one app fails, exit 1" sama "$rc" 1
if [[ "$(baris "$F/notify.log")" == 1 ]] && grep -q '^warn|.*beta' "$F/notify.log"; then
  semak "reset: one warn naming beta" 0
else
  semak "reset: one warn naming beta" 1
fi
periksa "reset: alfa logged rc 0" grep -q ' alfa 0 tenan dipadam: 0$' "$STATE_DIR/demo-set-semula.log"
periksa "reset: beta logged rc 1" grep -q ' beta 1 ' "$STATE_DIR/demo-set-semula.log"
if grep -q laman "$STATE_DIR/demo-set-semula.log"; then
  semak "reset: DEMO=0 app skipped" 1
else
  semak "reset: DEMO=0 app skipped" 0
fi
ulang; rm -f "$F/rc.rangka-beta"; touch "$F/stopped.rangka-alfa"
bash "$DIR/demo-set-semula.sh" >/dev/null 2>&1; rc=$?
if [[ "$rc" == 1 && "$(baris "$F/notify.log")" == 1 ]] && grep -q '^warn|.*alfa.*not running' "$F/notify.log"; then
  semak "reset: stopped container, warn" 0
else
  semak "reset: stopped container, warn" 1
fi

echo "ok $lulus/$jumlah"
[[ "$lulus" == "$jumlah" ]]

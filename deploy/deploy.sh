#!/usr/bin/env bash
# Deploy an Rangka app as a Docker container behind traefik. / Deploy apl Rangka.
set -euo pipefail

# --- tunables not in apl.env / tetapan di luar apl.env ---
BINA="${BINA:-$HOME/bin/bina-imej.sh}"
SEMAK_ALIAS="${SEMAK_ALIAS:-$HOME/ops/rangkaian/semak-alias.py}"
STATE_DIR="${STATE_DIR:-$HOME/.config/rangka}"
PORT_APL="${PORT_APL:-3000}"
SAHKAN_BERTURUT="${SAHKAN_BERTURUT:-3}"
CURL_MASA="${CURL_MASA:-10}"
CABANG="${CABANG:-main}"
ALAT_SET_SEMULA="${ALAT_SET_SEMULA:-/app/alat/demo-set-semula.mjs}"
SAHKAN_JS='fetch("http://127.0.0.1:'"$PORT_APL"'"+process.argv[1]).then(r=>process.exit(r.status===200?0:1)).catch(()=>process.exit(1))'

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(git -C "$DIR" rev-parse --show-toplevel)"

say()  { printf '%s\n' "$*"; }
warn() { printf 'WARN: %s\n' "$*" >&2; }
die()  { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
usage() {
  say "Usage: deploy.sh [--apl NAMA] [--rollback | --status | --help]"
  say "  (none)      build HEAD, replace container, install route / bina & ganti"
  say "  --rollback  restart previous image ($IMEJ:undur) / undur versi"
  say "  --status    show tag, health, route, public code / papar status"
}

# --- args / hujah ---
CMD=deploy; NAMA=laman
while (($#)); do
  case "$1" in
    --apl) NAMA="${2:?--apl needs a name}"; shift 2 ;;
    --rollback) CMD=rollback; shift ;;
    --status) CMD=status; shift ;;
    -h|--help) CMD=help; shift ;;
    *) die "unknown argument: $1" ;;
  esac
done
CONF="$DIR/apl.$NAMA.env"
[[ -f "$CONF" ]] || { [[ "$NAMA" == laman ]] && CONF="$DIR/apl.env"; }
[[ -f "$CONF" ]] || die "no settings file for app $NAMA"
# shellcheck source=/dev/null
source "$CONF"
DEMO="${DEMO:-0}"
[[ "$CMD" == help ]] && { usage; exit 0; }

url_awam="https://$HOS$LALUAN_SEMAK"

# --- helpers / pembantu ---
sihat_sekali() { docker exec "$KONTENA" node -e "$SAHKAN_JS" "$LALUAN_SEMAK" >/dev/null 2>&1; }

tunggu_sihat() {
  local i
  for ((i = 1; i <= SAHKAN_CUBA; i++)); do
    sihat_sekali && { say "healthy (try $i)"; return 0; }
    sleep "$SAHKAN_JEDA"
  done
  return 1
}

jalan_kontena() { # $1 = image
  docker rm -fv "$KONTENA" >/dev/null 2>&1 || true
  docker run -d --name "$KONTENA" --restart unless-stopped --network "$RANGKAIAN" \
    --cpus "$CPU" --memory "$MEMORI" -v "$VOLUM:/data" --env-file "$RAHSIA_FAIL" \
    -e BETTER_AUTH_URL="https://$HOS" "$1" >/dev/null
}

# Demo reset inside the container; create the empty DB file first (the script
# refuses a missing file). / Set semula demo; cipta fail DB kosong dahulu.
set_semula() {
  docker exec "$KONTENA" sh -c 'f="${RANGKA_DB_URL#file:}"; [ -f "$f" ] || : > "$f"' || return 1
  docker exec "$KONTENA" node "$ALAT_SET_SEMULA"
}

undur() {
  docker image inspect "$IMEJ:undur" >/dev/null 2>&1 || die "no $IMEJ:undur image to roll back to"
  [[ -f "$RAHSIA_FAIL" ]] || die "missing secrets file $RAHSIA_FAIL"
  jalan_kontena "$IMEJ:undur"
  tunggu_sihat || { warn "rollback image is not healthy either"; exit 1; }
  say "rolled back to $IMEJ:undur"
}

kod_awam() { curl -sS --max-time "$CURL_MASA" -o /dev/null -w '%{http_code}' "$url_awam" 2>/dev/null || true; }

pasang_route() { # returns 1 if skipped / 1 jika dilangkau
  local fail="$1" sedia
  if [[ -z "$(dig +short "$HOS")" ]]; then
    warn "DNS for $HOS not answering — route NOT installed (HTTP-01 would fail)"
    return 1
  fi
  sed -e "s|__RID__|$KONTENA|g" -e "s|__HOS__|$HOS|g" -e "s|__KONTENA__|$KONTENA|g" \
    "$DIR/route.traefik.tmpl.yaml" > "$fail"
  sedia="$(docker exec "$PROKSI" cat "$DINAMIK/$KONTENA.yaml" 2>/dev/null || true)"
  if [[ "$sedia" != "$(cat "$fail")" ]]; then
    docker cp "$fail" "$PROKSI:$DINAMIK/$KONTENA.yaml"
    say "route installed: $DINAMIK/$KONTENA.yaml"
  else
    say "route unchanged"
  fi
}

semak_awam() {
  local i ok=0
  for ((i = 1; i <= SAHKAN_CUBA; i++)); do
    if [[ "$(kod_awam)" == 200 ]]; then ok=$((ok + 1)); else ok=0; fi
    ((ok >= SAHKAN_BERTURUT)) && return 0
    sleep "$SAHKAN_JEDA"
  done
  return 1
}

catat_url() {
  curl -sSI --max-time "$CURL_MASA" "$url_awam" | grep -qi '^x-robots-tag:.*noindex' \
    || { warn "no X-Robots-Tag: noindex on $url_awam — not added to urls.txt"; return 0; }
  grep -qxF "$url_awam" "$DIR/urls.txt" || printf '%s\n' "$url_awam" >> "$DIR/urls.txt"
}

# --- commands / arahan ---
do_status() {
  local img="-" sihat=tidak undur=tiada route=tiada
  img="$(docker inspect -f '{{.Config.Image}}' "$KONTENA" 2>/dev/null || echo -)"
  sihat_sekali && sihat=ya
  docker image inspect "$IMEJ:undur" >/dev/null 2>&1 && undur=ada
  docker exec "$PROKSI" test -f "$DINAMIK/$KONTENA.yaml" 2>/dev/null && route=ada
  say "image: $img | healthy: $sihat | undur: $undur | route: $route | public: $(kod_awam)"
  if [[ "$DEMO" == 1 ]]; then say "demo: on"; else say "demo: off"; fi
}

do_deploy() {
  local sha prev="-" avail dir_rahsia
  cd "$ROOT"
  [[ -z "$(git status --porcelain)" ]] || die "working tree not clean"
  [[ "$(git rev-parse --abbrev-ref HEAD)" == "$CABANG" ]] || die "not on branch $CABANG"
  avail="$(df -BG --output=avail / | tail -1 | tr -dc '0-9')"
  ((avail >= CAKERA_MIN_GB)) || die "free space ${avail}G on / below ${CAKERA_MIN_GB}G"

  if [[ ! -f "$RAHSIA_FAIL" ]]; then # create secret once, never print / jangan cetak
    dir_rahsia="$(dirname "$RAHSIA_FAIL")"
    mkdir -p "$dir_rahsia"; chmod 0700 "$dir_rahsia"
    (umask 077; printf 'BETTER_AUTH_SECRET=%s\n' "$(openssl rand -hex 32)" > "$RAHSIA_FAIL")
    chmod 0600 "$RAHSIA_FAIL"
  fi
  # demo secret, created once, never printed / rahsia demo, sekali sahaja
  if [[ "$DEMO" == 1 ]] && ! grep -q '^RANGKA_DEMO_RAHSIA=' "$RAHSIA_FAIL"; then
    (umask 077; printf 'RANGKA_DEMO_RAHSIA=%s\n' "$(openssl rand -hex 32)" >> "$RAHSIA_FAIL")
    chmod 0600 "$RAHSIA_FAIL"
  fi
  # seed-account password (J9a): the benih.json value is public; the reset below re-hashes the seeded accounts
  # with this one. Created once, never printed / kata laluan akaun benih, sekali sahaja, jangan cetak
  if [[ "$DEMO" == 1 ]] && ! grep -q '^RANGKA_KATA_BENIH=' "$RAHSIA_FAIL"; then
    (umask 077; printf 'RANGKA_KATA_BENIH=%s\n' "$(openssl rand -hex 24)" >> "$RAHSIA_FAIL")
    chmod 0600 "$RAHSIA_FAIL"
  fi

  sha="$(git rev-parse --short HEAD)"
  # global (not local): the EXIT trap runs after this function returns / trap EXIT berjalan selepas fungsi tamat
  tmp="$(mktemp -d)"; fail="$(mktemp)"
  trap 'rm -rf "${tmp:-}" "${fail:-}"' EXIT
  git archive HEAD | tar -x -C "$tmp"
  "$BINA" -t "$IMEJ:$sha" --build-arg "APP=$APL" "$tmp"

  if docker inspect "$KONTENA" >/dev/null 2>&1; then
    prev="$(docker inspect -f '{{.Image}}' "$KONTENA")"
    docker tag "$prev" "$IMEJ:undur"
  fi
  if docker image inspect "$IMEJ:undur" >/dev/null 2>&1; then # holder keeps image safe from prune
    docker rm -fv "${KONTENA}-undur" >/dev/null 2>&1 || true
    docker create --name "${KONTENA}-undur" "$IMEJ:undur" >/dev/null
  fi
  if [[ -f "$SEMAK_ALIAS" ]]; then
    python3 "$SEMAK_ALIAS" || warn "semak-alias reported issues"
  fi

  jalan_kontena "$IMEJ:$sha"
  if ! tunggu_sihat; then
    warn "container never healthy — rolling back"
    undur; exit 1
  fi
  if [[ "$DEMO" == 1 ]] && ! set_semula; then
    warn "demo reset failed — rolling back"
    undur; exit 1
  fi
  mkdir -p "$STATE_DIR"
  printf '%s %s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$sha" "$prev" >> "$STATE_DIR/deploy-$APL.log"

  pasang_route "$fail" || { say "deployed $IMEJ:$sha (no route)"; return 0; }
  if semak_awam; then
    catat_url
    say "deployed $IMEJ:$sha — $url_awam OK"
  else
    warn "public check failed for $url_awam (container is healthy; traefik/cert may need time)"
    exit 2
  fi
}

case "$CMD" in
  deploy) do_deploy ;;
  rollback) undur ;;
  status) do_status ;;
esac

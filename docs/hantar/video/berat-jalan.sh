#!/bin/sh
# The heavy part of the video build, run INSIDE a berat job (copied there as jalan.sh by berat-render.sh; cwd = $KERJA):
# frames (the vp kit's render_pentas.py, one worker per CPU, at most 8) -> vp bunyi -> vp gabung -> siap.sh; results in $KELUAR.
# Installs ffmpeg / numpy / Python Playwright when the image lacks them (Depot runs it as root; the playwright image has the browsers).
set -eu
log() { echo "[$(date -u +%T)] $*"; }
KERJA=${KERJA:-$PWD}; KELUAR=${KELUAR:?KELUAR not set}; NAMA=${NAMA:-rangka-video-v3.mp4}
export DEBIAN_FRONTEND=noninteractive
apt=""
command -v ffmpeg >/dev/null 2>&1 || apt="$apt ffmpeg"
python3 -c 'import numpy' 2>/dev/null || apt="$apt python3-numpy"
python3 -c 'import playwright' 2>/dev/null || apt="$apt python3-pip"
if [ -n "$apt" ]; then
  [ "$(id -u)" = 0 ] || { log "missing:$apt and not root"; exit 3; }
  log "apt-get:$apt"; apt-get update -qq >/dev/null && apt-get install -y -qq --no-install-recommends $apt >/dev/null
fi
python3 -c 'import playwright' 2>/dev/null || { log "pip playwright"; python3 -m pip install -q --break-system-packages playwright==1.49.0; }
log "python $(python3 -c 'import sys;print(sys.version.split()[0])') · ffmpeg $(ffmpeg -version | head -1 | cut -d' ' -f3) · nproc $(nproc)"
cd "$KERJA/video"
F=$(python3 -c "import json;g=json.load(open('garis.json'))['video'];print(int(round(g['panjang']*g['fps'])))")
N=$(nproc); [ "$N" -gt 8 ] && N=8
rm -rf work/bingkai-l; mkdir -p work/bingkai-l
log "render $F frames, $N workers"
i=0; pids=""
while [ "$i" -lt "$N" ]; do a=$((F*i/N)); z=$((F*(i+1)/N)); python3 work/render_pentas.py work l "$a" "$z" & pids="$pids $!"; i=$((i+1)); done
rc=0; for p in $pids; do wait "$p" || rc=1; done
n=$(ls work/bingkai-l | wc -l); log "frames $n/$F rc=$rc"
[ "$rc" -eq 0 ] && [ "$n" -eq "$F" ] || exit 1
export VP_SFX="$KERJA/sfx" VP_FILEDROP="$KELUAR" VP_TANPA_SCRIBE=1
log "vp bunyi"; python3 "$KERJA/kit/vp.py" bunyi . | tail -2
log "vp gabung"; python3 "$KERJA/kit/vp.py" gabung . | tail -4
REK=$(python3 -c "import json,os;print(os.path.expanduser(json.load(open('garis.json'))['rakaman']['fail']))")
mkdir -p "$(dirname "$REK")"; [ -e "$REK" ] || cp "$KERJA/rakaman/$(basename "$REK")" "$REK"
log "siap.sh"; bash siap.sh "$KELUAR/$NAMA"
cp work/semak-akhir.mp3 work/data.js keluar/rangka-video-16x9-poster.jpg "$KELUAR/"
log "done"; ls -la "$KELUAR"

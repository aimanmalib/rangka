#!/usr/bin/env bash
# Frames, sound, mp4 and siap.sh as ONE berat job (the host is shared: no render or encode on it). Run from this folder after
# `vp suara .` and `vp data .`:  bash berat-render.sh [name.mp4]   (default rangka-video-v3.mp4)
# Copies what the job needs (stage, captures, voice lines, the vp kit, the Kenney SFX, the Kiro recording) into a temp folder and runs
# berat-jalan.sh there on Depot (kolam containers are not root: no apt for ffmpeg / pip). Result: ~/kolam-hasil/<berat id>/<name>
# (+ .srt, semak-akhir.mp3, poster); copy the mp4 and the .srt to the drop folder yourself — never over rangka-video-v2/akhir.
set -euo pipefail
cd "$(dirname "$0")"
NAMA=${1:-rangka-video-v3.mp4}
KIT=$(dirname "$(readlink -f "$(command -v vp)")")
SFX=${VP_SFX:-$HOME/rujukan-luar/brag/skills/brag/assets/sfx}
REK=$(python3 -c "import json,os;print(os.path.expanduser(json.load(open('garis.json'))['rakaman']['fail']))")
B=$(mktemp -d "${TMPDIR:-/tmp}/rangka-berat-XXXXXX"); trap 'rm -rf "$B"' EXIT
mkdir -p "$B/video/work" "$B/kit" "$B/rakaman"
cp garis.json skrip.json siap.sh "$B/video/"
cp -r work/aset work/suara "$B/video/work/"
cp work/stage.html work/data.js work/bukti.js "$B/video/work/"
cp "$KIT"/vp.py "$KIT"/pentas.js "$KIT"/pentas.css "$KIT"/render_pentas.py "$KIT"/sebutan.json "$B/kit/"
cp "$KIT"/pentas.js "$KIT"/pentas.css "$KIT"/render_pentas.py "$B/video/work/"
cp -r "$SFX" "$B/sfx"; cp "$REK" "$B/rakaman/"; cp berat-jalan.sh "$B/jalan.sh"
berat --hanya depot --resepi playwright --jam 2 --dari "$B" -- "NAMA=$NAMA sh jalan.sh"

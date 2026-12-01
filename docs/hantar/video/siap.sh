#!/usr/bin/env bash
# Final step of the demo video, after `vp gabung .` (run from this folder):
#  1. overlays the recorded Kiro run (garis.json `rakaman.potongan`) into its frame, cropped and sped up to fit the scene;
#  2. two-pass loudnorm to the house target (-16.5 LUFS, true peak <= -1.5 dBTP; ~/hackathon/profil.json hantar.semak);
#  3. prints the measurements the gate checks (durations, loudness, peak, long silences) and copies the file to the drop.
# Usage: bash siap.sh [out.mp4]   (default $VP_FILEDROP/rangka-video-v2.mp4: the vp kit's drop folder)
set -eu
cd "$(dirname "$0")"
IN=keluar/rangka-video-16x9-tanpa-muzik.mp4
OUT=${1:-${VP_FILEDROP:?set VP_FILEDROP to the drop folder}/rangka-video-v2.mp4}   # v1 (rangka-video-akhir.mp4) stays as the fallback: never overwrite it
MID=work/tindih.mp4
# The recording, one `potongan` after another: stage [mula, akhir] shows recording [dari, hingga], cropped and scaled to `kotak`.
FAIL=$(python3 -c "import json,os;print(os.path.expanduser(json.load(open('garis.json'))['rakaman']['fail']))")
FC=$(python3 - <<'PY'
import json
r = json.load(open("garis.json"))["rakaman"]
x, y, w, h = r["kotak"]
p = r["potongan"]
f = [f"[1:v]split={len(p)}" + "".join(f"[s{i}]" for i in range(len(p)))]
lalu = "0:v"
for i, q in enumerate(p):
    k = (q["akhir"] - q["mula"]) / (q["hingga"] - q["dari"])
    cx, cy, cw, ch = q["potong"]
    f.append(f"[s{i}]trim=start={q['dari']}:end={q['hingga']},setpts=(PTS-STARTPTS)*{k}+{q['mula']}/TB,"
             f"crop=iw*{cw}:ih*{ch}:iw*{cx}:ih*{cy},scale={w}:{h}:flags=lanczos,format=yuv420p[r{i}]")
    f.append(f"[{lalu}][r{i}]overlay={x}:{y}:enable='between(t,{q['mula']},{q['akhir']})':eof_action=pass[v{i}]")
    lalu = f"v{i}"
f[-1] = f[-1].rsplit("[", 1)[0] + "[v]"
print(";".join(f))
PY
)
ffmpeg -v error -y -i "$IN" -i "$FAIL" -filter_complex "$FC" \
  -map "[v]" -map 0:a -c:v libx264 -crf 18 -preset medium -pix_fmt yuv420p -c:a copy -movflags +faststart "$MID"

J=$(ffmpeg -hide_banner -i "$MID" -af loudnorm=I=-16.5:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { python3 -c "import json,sys;print(json.loads(sys.stdin.read())['$1'])" <<<"$J"; }
ffmpeg -v error -y -i "$MID" -c:v copy -af "loudnorm=I=-16.5:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$OUT"

# Subtitles next to the video (same words and timings as the burned-in captions: work/data.js from `vp data`).
python3 - "$OUT" <<'PY'
import json, re, sys
d = json.loads(open("work/data.js").read()[len("window.DATA="):-1])
def ts(t): return f"{int(t // 3600):02}:{int(t % 3600 // 60):02}:{int(t % 60):02},{int(round(t % 1 * 1000)) % 1000:03}"
cues = []
for bid in d["garis"]["sari_kata"] + ["tutup"]:
    cur = []
    for i, w in enumerate(d["kata"][bid]):
        cur.append(w)
        if len(cur) >= 8 or re.search(r"[.,:?!]$", w["w"]) and len(cur) >= 3 or i == len(d["kata"][bid]) - 1:
            cues.append([cur[0]["a"], cur[-1]["b"] + 0.3, " ".join(x["w"] for x in cur)])
            cur = []
cues.sort()
for a, b in zip(cues, cues[1:]):
    a[1] = min(a[1], b[0] - 0.02)          # no overlapping cues
out = [f"{n}\n{ts(a)} --> {ts(b)}\n{t}\n" for n, (a, b, t) in enumerate(cues, 1)]
n = len(out)
open(sys.argv[1].rsplit(".", 1)[0] + ".srt", "w").write("\n".join(out))
print("srt:", n, "cues")
PY

echo "== duration (format / video / audio)"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT"
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,duration -of csv=p=0 "$OUT"
ffprobe -v error -select_streams a:0 -show_entries stream=duration -of csv=p=0 "$OUT"
echo "== loudness (integrated, true peak)"
ffmpeg -hide_banner -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E '^\s+(I:|Peak:)' | tail -2
echo "== silences > 3 s"
ffmpeg -hide_banner -nostats -i "$OUT" -af silencedetect=noise=-45dB:d=3 -f null - 2>&1 | grep -E 'silence_(start|end)' || echo "none"
echo "ok: $OUT"

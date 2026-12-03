#!/usr/bin/env python3
"""Prepare the video's work folder: screens, numbers and file excerpts. Run from anywhere: python3 docs/hantar/video/bina.py
  (--bukti: only work/bukti.js, for a checkout without the gallery's raw screens, e.g. a worktree that already holds work/aset)

  work/aset/*.png   gallery raw screens (state/galeri/mentah, from scripts/galeri/tangkap.py) next to this folder's own
                    captures (tangkap.py); desktop screens are scaled to 2880 px wide (enough for a 1920 px frame)
  work/bukti.js     window.BUKTI = {angka: <scripts/angka.mjs>, kad: [{fail, baris}]} — real lines from the files in bukti.json
Then: vp data . && vp render . l && vp bunyi . && vp gabung . && bash siap.sh   (all from this folder; see SKRIP-VIDEO.md)
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

SINI = Path(__file__).resolve().parent
AKAR = SINI.parents[2]
ASET = SINI / "work/aset"
MENTAH = AKAR / "state/galeri/mentah"
DARI_GALERI = ["tempah-xray-1440", "hadir-xray-1440", "tempah-tetapan-ip13", "hadir-tetapan-ip13",
               "penyewa-sk-cempaka-biru-ip13", "penyewa-bengkel-seri-jati-ip13", "penyewa-rumah-hantu-bukit-kabus-ip13"]


def aset() -> None:
    ASET.mkdir(parents=True, exist_ok=True)
    for n in DARI_GALERI:
        src = MENTAH / f"{n}.png"
        if not src.exists():
            raise SystemExit(f"missing {src}: run scripts/galeri/tangkap.py first")
        im = Image.open(src)
        if im.width > 2880:
            im.resize((2880, round(im.height * 2880 / im.width)), Image.LANCZOS).save(ASET / f"{n}.png")
        else:
            shutil.copy(src, ASET / f"{n}.png")
    shutil.copy(AKAR / "docs/images/logo.svg", ASET / "logo.svg")
    for f in ASET.glob("hadir-proj-*.png"):
        im = Image.open(f)
        if im.width > 2880:
            im.resize((2880, round(im.height * 2880 / im.width)), Image.LANCZOS).save(f)


def bukti() -> None:
    nod = os.environ.get("NODE", "node")
    angka = json.loads(subprocess.check_output([nod, "scripts/angka.mjs"], cwd=AKAR, text=True))
    kad = []
    for k in json.loads((SINI / "bukti.json").read_text())["kad"]:
        baris = (AKAR / k["fail"]).read_text(encoding="utf-8").splitlines()
        i = next(j for j, b in enumerate(baris) if k["cari"] in b)
        kad.append({"fail": k["fail"], "mula": i + 1, "baris": baris[i:i + k["n"]]})
    (SINI / "work/bukti.js").write_text("window.BUKTI=" + json.dumps({"angka": angka, "kad": kad}, ensure_ascii=False) + ";")
    print("bukti:", len(kad), "kad; angka", {k: angka[k] for k in ("ujian", "kiro")})


if __name__ == "__main__":
    if "--bukti" not in sys.argv[1:]:
        aset()
    bukti()

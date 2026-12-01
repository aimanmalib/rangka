#!/usr/bin/env python3
"""Product pictures for the laman (J2): the live demo of Tempah and Hadir with X-ray on, captured in WebKit.

For each app, face (1440x900 desktop, iPhone 13) and language (en, ms): open `<app>/<lang>/masuk?demo=1`, press
"Try as admin" (a new demo copy, nothing typed), turn X-ray on the way a user does (X key on desktop, the top-bar toggle
on the phone), wait two animation frames, take a PNG, then write WebP files with ffmpeg:

  <keluar>/<app>-<face>-<lang>.webp        X-ray on; desktop 1440 px wide, phone 585 px wide (half of the 3x capture)
  <keluar>/<app>-<face>-<lang>-tanpa.webp  the same demo copy a moment earlier, X-ray off (J16: the hero's first frame)

The laman shows these files with <img>; they are generated output, never edited by hand. Rerun after a visible change in
the apps, then commit the WebP files.

Usage (live demo, the default):
  python3 e2e/tangkap_laman.py [--keluar apps/laman/public/produk] [--png <dir>]
Exit code 1 when a capture fails (that file is then left as it was).
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

from demo_asas import AKAR, konteks_demo, limpah, tekan_demo
from xray import hidupkan
from xray_js import DUA_BINGKAI_JS

URL = {"tempah": "https://tempah-rangka.sasateguh.com", "hadir": "https://hadir-rangka.sasateguh.com"}
MUKA = {"1440": 1440, "ip13": 585}  # face -> WebP width


class _Catat:
    """The minimal check sink `hidupkan` writes to; prints each line."""

    def rekod(self, nama: str, lulus: bool, butir: object = "") -> None:
        print(f"{'LULUS' if lulus else 'GAGAL'} {nama} {butir}", flush=True)


def tangkap(b, app: str, face: str, lang: str, png: Path, png_tanpa: Path) -> None:
    opts = {"viewport": {"width": 1440, "height": 900}} if face == "1440" else dict(b._rangka_ip13)
    ctx, _ = konteks_demo(b, opts, f"{app}-{face}-{lang}")
    try:
        pg = ctx.new_page()
        pg.goto(f"{URL[app]}/{lang}/masuk?demo=1", wait_until="networkidle")
        tekan_demo(pg, lang, "admin", 45.0)
        pg.wait_for_load_state("networkidle")
        pg.evaluate(DUA_BINGKAI_JS)
        pg.screenshot(path=str(png_tanpa))
        hidupkan(_Catat(), pg, f"{app} {face}-{lang}", face == "ip13")
        pg.evaluate(DUA_BINGKAI_JS)
        sw, cw = limpah(pg)
        print(f"{app} {face}-{lang}: scrollWidth {sw} clientWidth {cw}", flush=True)
        pg.screenshot(path=str(png))
    finally:
        ctx.close()


def webp(png: Path, keluar: Path, lebar: int) -> None:
    tmp = keluar.with_suffix(".tmp.webp")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(png), "-vf", f"scale={lebar}:-1:flags=lanczos",
                    "-c:v", "libwebp", "-quality", "82", "-compression_level", "6", str(tmp)], check=True)
    tmp.replace(keluar)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--keluar", default=str(AKAR / "apps/laman/public/produk"))
    ap.add_argument("--png", default=None, help="keep the PNG captures in this folder")
    a = ap.parse_args()
    keluar = Path(a.keluar)
    keluar.mkdir(parents=True, exist_ok=True)
    kerja = Path(a.png) if a.png else Path(tempfile.mkdtemp(prefix="tangkap-laman-"))
    kerja.mkdir(parents=True, exist_ok=True)
    gagal = 0
    try:
        with sync_playwright() as p:
            b = p.webkit.launch()
            b._rangka_ip13 = p.devices["iPhone 13"]
            for app in URL:
                for face, lebar in MUKA.items():
                    for lang in ("en", "ms"):
                        nama = f"{app}-{face}-{lang}"
                        try:
                            tangkap(b, app, face, lang, kerja / f"{nama}.png", kerja / f"{nama}-tanpa.png")
                            webp(kerja / f"{nama}.png", keluar / f"{nama}.webp", lebar)
                            webp(kerja / f"{nama}-tanpa.png", keluar / f"{nama}-tanpa.webp", lebar)
                            print(f"ditulis {nama}.webp ({(keluar / f'{nama}.webp').stat().st_size} bait)", flush=True)
                        except Exception as e:  # noqa: BLE001 — one failed capture must not stop the others
                            gagal += 1
                            print(f"GAGAL {nama}: {e}", flush=True)
            b.close()
    finally:
        if not a.png:
            shutil.rmtree(kerja, ignore_errors=True)
    print(f"tangkap_laman: {8 - gagal}/8")
    return 1 if gagal else 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Cover the demo tenant's slug on the projector captures of tangkap_v2.py (QR code + check-in address), in place.
Boxes and text: tangkap.json `v2.tutup`. Run after tangkap_v2.py: python3 docs/hantar/video/tutup_alamat.py"""
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SINI = Path(__file__).resolve().parent
T = json.loads((SINI / "tangkap.json").read_text())["v2"]["tutup"]
FON = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", T["saiz_fon"])

for n in T["fail"]:
    f = SINI / "work/aset" / f"{n}.png"
    im = Image.open(f).convert("RGB")
    x0, y0, x1, y1 = T["qr"]
    k = T["blok"]
    qr = im.crop((x0, y0, x1, y1))
    qr = qr.resize((max(1, (x1 - x0) // k), max(1, (y1 - y0) // k)), Image.BILINEAR).resize((x1 - x0, y1 - y0), Image.NEAREST)
    im.paste(qr, (x0, y0))
    a = T["alamat"]
    latar = im.getpixel((a[0] - 4, a[1] + 10))
    d = ImageDraw.Draw(im)
    d.rectangle(a, fill=latar)
    d.text(tuple(T["ganti_xy"]), T["ganti"], font=FON, fill=(24, 32, 40))
    im.save(f)
    print("tutup", n)

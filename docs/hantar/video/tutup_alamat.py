#!/usr/bin/env python3
"""Cover the demo tenant's slug on the projector captures (QR code + check-in address), in place.

  python3 docs/hantar/video/tutup_alamat.py        v2 captures of tangkap_v2.py: boxes and text in tangkap.json `v2.tutup`
  python3 docs/hantar/video/tutup_alamat.py --v3   v3 captures of tangkap_v3.py: boxes measured on the page at capture time
                                                   (work/aset/kotak.json `hadir_tutup`); style (blocks, text) from `v2.tutup`
tangkap_v3.py calls `tutup()` itself right after each projector capture."""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SINI = Path(__file__).resolve().parent
T = json.loads((SINI / "tangkap.json").read_text())["v2"]["tutup"]


def tutup(f: Path, qr: list, alamat: list, ganti_xy: list, saiz_fon: int) -> None:
    """Pixelate the QR box into `blok`-px blocks; paint over the address box and write `ganti` at `ganti_xy` (image px)."""
    im = Image.open(f).convert("RGB")
    x0, y0, x1, y1 = (round(v) for v in qr)
    k = T["blok"]
    kod = im.crop((x0, y0, x1, y1))
    kod = kod.resize((max(1, (x1 - x0) // k), max(1, (y1 - y0) // k)), Image.BILINEAR).resize((x1 - x0, y1 - y0), Image.NEAREST)
    im.paste(kod, (x0, y0))
    a = [round(v) for v in alamat]
    latar = im.getpixel((a[0] - 4, a[1] + 10))
    d = ImageDraw.Draw(im)
    d.rectangle(a, fill=latar)
    fon = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", saiz_fon)
    d.text(tuple(round(v) for v in ganti_xy), T["ganti"], font=fon, fill=(24, 32, 40))
    im.save(f)
    print("tutup", f.name)


if __name__ == "__main__":
    if "--v3" in sys.argv[1:]:
        K = json.loads((SINI / "work/aset/kotak.json").read_text())["hadir_tutup"]
        for n in K["fail"]:
            tutup(SINI / "work/aset" / f"{n}.png", K["qr"], K["alamat"], K["ganti_xy"], K["saiz_fon"])
    else:
        for n in T["fail"]:
            tutup(SINI / "work/aset" / f"{n}.png", T["qr"], T["alamat"], T["ganti_xy"], T["saiz_fon"])

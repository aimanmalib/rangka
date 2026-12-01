"""Social preview card for the GitHub repository (1280x640, under 1 MB): docs/images/social-preview.png.

Built from real product captures already in the repo (docs/images/tempah-xray-1440.png in a browser frame,
docs/images/hadir-iphone13.png in a phone frame) and the brand mark docs/images/logo.svg. Colours are the
skeleton's tokens (packages/ui/tokens.css); fonts are the ones the live Rangka site serves. No generated imagery.
Text lives in teks.json next to this file. Written by Claude Code (not product code).

    python3 docs/hantar/kad-sosial/jana.py [--keluar docs/images/social-preview.png] [--laman https://rangka.sasateguh.com/en]
"""
import argparse
import base64
import json
import re
import sys
import urllib.request
from pathlib import Path

AKAR = Path(__file__).resolve().parents[3]
SINI = Path(__file__).resolve().parent
LEBAR, TINGGI, BAIT_MAKS = 1280, 640, 1_000_000


def token(nama):
    css = (AKAR / "packages/ui/tokens.css").read_text()
    m = re.search(r"--%s\s*:\s*(#[0-9a-fA-F]{3,8})\b" % re.escape(nama), css)
    if not m:
        sys.exit("token --%s not in tokens.css" % nama)
    return m.group(1)


def data_uri(laluan, jenis):
    return "data:%s;base64,%s" % (jenis, base64.b64encode((AKAR / laluan).read_bytes()).decode())


def css_laman(url):
    """Stylesheets of the live site (they carry its @font-face rules); empty list when offline = system fonts."""
    try:
        rq = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (rangka social card)"})
        html = urllib.request.urlopen(rq, timeout=20).read().decode("utf-8", "replace")
    except OSError as e:
        print("warning: %s not read (%s); system fonts" % (url, e), file=sys.stderr)
        return []
    asal = re.match(r"https?://[^/]+", url).group(0)
    return [asal + h for h in re.findall(r'href="(/_next/static/[^"]+\.css)"', html)]


def html_kad(t, css):
    papan, kapur, pensel, garis = (token(n) for n in ("papan", "kapur", "pensel", "garis"))
    pautan = "".join('<link rel="stylesheet" href="%s">' % h for h in css)
    return """<!doctype html><html><head><meta charset="utf-8">%(pautan)s<style>
html,body{margin:0;padding:0;background:%(papan)s}
.kad{position:relative;width:%(w)dpx;height:%(h)dpx;overflow:hidden;background:%(papan)s;color:%(kapur)s;
  font-family:"Atkinson Hyperlegible",system-ui,sans-serif}
.kiri{position:absolute;left:64px;top:60px;width:505px}
.jenama{display:flex;align-items:center;gap:18px}
.jenama img{width:72px;height:72px;border-radius:16px}
.jenama b{font:700 44px/1 "Bricolage Grotesque",system-ui,sans-serif;letter-spacing:-0.5px}
h1{margin:44px 0 0;font:700 44px/1.08 "Bricolage Grotesque",system-ui,sans-serif;letter-spacing:-1px}
h1 em{font-style:normal;color:%(pensel)s}
p{margin:22px 0 0;font-size:24px;line-height:1.35;color:%(garis)s}
.kaki{position:absolute;left:64px;bottom:52px;display:flex;gap:10px}
.kaki span{border:2px solid %(pensel)s;color:%(pensel)s;border-radius:999px;padding:7px 16px;font-size:19px}
.pelayar{position:absolute;left:575px;top:70px;width:760px;border-radius:14px;overflow:hidden;background:%(kapur)s;
  box-shadow:0 24px 60px rgba(0,0,0,.35)}
.pelayar .bar{height:30px;background:#e4e9e5;display:flex;align-items:center;gap:8px;padding-left:14px}
.pelayar .bar i{width:11px;height:11px;border-radius:50%%;background:#b9c3be;display:block}
.pelayar img{display:block;width:100%%}
.telefon{position:absolute;left:990px;top:236px;width:250px;height:412px;border-radius:38px;background:#0b1010;padding:10px;
  box-shadow:0 24px 60px rgba(0,0,0,.45)}
.telefon img{display:block;width:100%%;height:100%%;object-fit:cover;object-position:top;border-radius:29px}
</style></head><body><div class="kad">
<div class="kiri"><div class="jenama"><img src="%(logo)s" alt=""><b>%(nama)s</b></div>
<h1>%(tajuk1)s<br><em>%(tajuk2)s</em></h1><p>%(ayat)s</p></div>
<div class="kaki">%(cip)s</div>
<div class="pelayar"><div class="bar"><i></i><i></i><i></i></div><img src="%(desktop)s" alt=""></div>
<div class="telefon"><img src="%(telefon)s" alt=""></div>
</div></body></html>""" % dict(
        pautan=pautan, papan=papan, kapur=kapur, pensel=pensel, garis=garis, w=LEBAR, h=TINGGI,
        logo=data_uri("docs/images/logo.svg", "image/svg+xml"), nama=t["nama"], tajuk1=t["tajuk1"], tajuk2=t["tajuk2"],
        ayat=t["ayat"], cip="".join("<span>%s</span>" % c for c in t["cip"]),
        desktop=data_uri(t["desktop"], "image/png"), telefon=data_uri(t["telefon"], "image/png"))


def main(argv=None):
    a = argparse.ArgumentParser()
    a.add_argument("--keluar", default=str(AKAR / "docs/images/social-preview.png"))
    a.add_argument("--laman", default="https://rangka.sasateguh.com/en")
    o = a.parse_args(argv)
    t = json.loads((SINI / "teks.json").read_text())
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.webkit.launch()
        pg = b.new_page(viewport={"width": LEBAR, "height": TINGGI})
        pg.set_content(html_kad(t, css_laman(o.laman)), wait_until="networkidle")
        pg.evaluate("document.fonts.ready")
        pg.wait_for_timeout(500)
        pg.locator(".kad").screenshot(path=o.keluar)
        b.close()
    from PIL import Image
    im = Image.open(o.keluar)
    if Path(o.keluar).stat().st_size > BAIT_MAKS:
        im.convert("RGB").quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(o.keluar, optimize=True)
    n = Path(o.keluar).stat().st_size
    print("%s %dx%d %d bytes" % (o.keluar, *Image.open(o.keluar).size, n))
    return 0 if Image.open(o.keluar).size == (LEBAR, TINGGI) and n <= BAIT_MAKS else 1


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Tangkapan skrin + semakan limpahan lakaran konsep (P1).

Guna: python3 scripts/tangkap-konsep.py <k1|k2|k3>... [--keluar DIR]
- WebKit iPhone 13 (telefon: skrin atas + skrin aplikasi B) + WebKit 1440x900 (desktop) + WebKit 320 px (semakan limpahan sahaja).
- Tunggu 3 s selepas muat (crash WebKit akibat penapis muncul beberapa saat kemudian — ~/CLAUDE.md).
- Keluar 1 jika mana-mana halaman melimpah (scrollWidth > clientWidth) atau halaman crash.
"""
import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright

AKAR = pathlib.Path(__file__).resolve().parent.parent
LIMPAH_JS = """() => {
  const d = document.documentElement;
  const lebar = d.clientWidth;
  const luar = [...document.querySelectorAll('body *')].filter(e => {
    const r = e.getBoundingClientRect();
    if (r.width === 0) return false;
    let p = e.parentElement;
    while (p && p !== document.body) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return false;
      p = p.parentElement;
    }
    return r.right > lebar + 1 || r.left < -1;
  }).slice(0, 5).map(e => e.tagName.toLowerCase() + '.' + [...e.classList].join('.'));
  return {scroll: d.scrollWidth, client: lebar, luar};
}"""


def semak(halaman, label):
    h = halaman.evaluate(LIMPAH_JS)
    ok = h["scroll"] <= h["client"] and not h["luar"]
    print(f"{label}: scrollWidth={h['scroll']} clientWidth={h['client']} luar={h['luar']} {'LULUS' if ok else 'GAGAL'}")
    return ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("konsep", nargs="+")
    ap.add_argument("--keluar", default=str(pathlib.Path.home() / "portal" / "uploads"))
    a = ap.parse_args()
    keluar = pathlib.Path(a.keluar)
    lulus = True
    with sync_playwright() as p:
        b = p.webkit.launch()
        tetapan = {
            "telefon": dict(p.devices["iPhone 13"]),
            "desktop": {"viewport": {"width": 1440, "height": 900}},
            "320": {"viewport": {"width": 320, "height": 640}, "is_mobile": True, "has_touch": True},
        }
        for k in a.konsep:
            url = (AKAR / "konsep" / k / "index.html").as_uri()
            for nama, opsyen in tetapan.items():
                ctx = b.new_context(**opsyen)
                hal = ctx.new_page()
                crash = []
                hal.on("crash", lambda *_: crash.append(1))
                hal.goto(url, wait_until="load", timeout=30000)
                hal.wait_for_timeout(3000)
                if crash:
                    print(f"{k}/{nama}: CRASH")
                    lulus = False
                else:
                    lulus &= semak(hal, f"{k}/{nama}")
                    if nama == "desktop":
                        hal.screenshot(path=str(keluar / f"rangka-konsep-{k}-{nama}.png"), full_page=True)
                    elif nama == "telefon":
                        # skrin sebenar (bukan halaman penuh: unsur `fixed` terlukis di tengah tangkapan penuh)
                        hal.screenshot(path=str(keluar / f"rangka-konsep-{k}-{nama}.png"))
                        hal.evaluate("document.querySelectorAll('section.r-panel')[1]?.scrollIntoView()")
                        hal.wait_for_timeout(300)
                        hal.screenshot(path=str(keluar / f"rangka-konsep-{k}-{nama}-b.png"))
                    # tatal ke bawah: navigasi bawah mesti kekal dan halaman tidak melimpah selepas tatal
                    hal.evaluate("window.scrollBy(0, 1500)")
                    hal.wait_for_timeout(400)
                    lulus &= semak(hal, f"{k}/{nama} selepas tatal")
                ctx.close()
        b.close()
    sys.exit(0 if lulus else 1)


if __name__ == "__main__":
    main()

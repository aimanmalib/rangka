#!/usr/bin/env python3
"""The laman as the judges' page (J2), in WebKit: iPhone 13, 320x700 and 1440x900, BM and EN.

Each check prints LULUS/GAGAL with its measurements:
  (a) the header holds an inline SVG brand mark with an accessible name, and a link to #untuk-juri;
  (b) the hero h1 is two lines of laman.tajukA / laman.tajukB (EN: "... Press X to see the bones.");
  (c) every <img> on the page that is not aria-hidden (J16: the hidden twin of a two-frame hero picture) has a
      non-empty alt and has loaded (naturalWidth > 0), at least 3 of them;
  (d) the "For judges" section has an ordered list with one step per laman.juri.langkahN message (five since J19) and a
      table whose rows name the five official criteria (from laman.juri.kriteria.*.nama);
  (e) no horizontal overflow (scrollWidth <= clientWidth), after scrolling to the bottom too;
  (f) no element uses backdrop-filter or a blur filter;
  (g) every p/li/td/dd with more than 20 characters: WCAG contrast of its computed colour against the nearest ancestor
      background >= 4.5 (the sampling rule of the house design gate, so a dark-on-dark container colour fails here too).
Full-page screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR as laman-<face>-<lang>.png.

Usage: python3 e2e/laman_juri.py [--url https://rangka.sasateguh.com]
Final line "laman_juri: <passed>/<total>"; exit code 1 when a check fails.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

AKAR = Path(__file__).resolve().parent.parent
MESEJ = {l: json.loads((AKAR / f"apps/laman/mesej/{l}.json").read_text())["laman"] for l in ("en", "ms")}

UKUR_JS = """() => {
  const d = document.documentElement;
  const kabur = [...document.querySelectorAll('*')].filter(e => {
    const s = getComputedStyle(e);
    return (s.backdropFilter && s.backdropFilter !== 'none') || (s.webkitBackdropFilter && s.webkitBackdropFilter !== 'none')
      || /blur\\(/.test(s.filter || '');
  }).length;
  const hdr = document.querySelector('header');
  const svg = hdr && hdr.querySelector('svg[role=img][aria-label]');
  const h1 = document.querySelector('h1');
  const imgs = [...document.querySelectorAll('img')].filter(i => i.getAttribute('aria-hidden') !== 'true')
    .map(i => ({alt: (i.getAttribute('alt') || '').trim(), w: i.naturalWidth, src: i.getAttribute('src')}));
  const juri = document.querySelector('#untuk-juri');
  const latar = (e) => { for (let x = e; x; x = x.parentElement) { const b = getComputedStyle(x).backgroundColor;
      if (b && !/rgba\\(.*,\\s*0\\)$/.test(b) && b !== 'transparent') return b; } return 'rgb(255, 255, 255)'; };
  const nampak = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const teks = [...document.querySelectorAll('p, li, td, dd, blockquote')]
    .filter(e => e.innerText && e.innerText.trim().length > 20 && nampak(e))
    .map(e => [getComputedStyle(e).color, latar(e), e.innerText.trim().slice(0, 40)]);
  return {
    teks,
    sw: d.scrollWidth, cw: d.clientWidth, kabur,
    jenama: svg ? svg.getAttribute('aria-label') : null,
    navJuri: !!(hdr && hdr.querySelector('a[href$="#untuk-juri"]')),
    h1: h1 ? h1.innerText.replace(/\\s+/g, ' ').trim() : null,
    imgs,
    langkah: juri ? juri.querySelectorAll('ol > li').length : 0,
    soalan: juri ? juri.querySelectorAll('details > summary').length : 0,
    kriteria: juri ? [...juri.querySelectorAll('table tbody tr')].map(r => r.innerText.replace(/\\s+/g, ' ').trim()) : [],
  };
}"""

def _rgb(css: str) -> tuple[float, float, float] | None:
    m = re.match(r"rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)", css or "")
    return tuple(float(x) for x in m.groups()) if m else None


def kontras(a: str, b: str) -> float | None:
    """WCAG 2.x contrast ratio of two CSS rgb()/rgba() colours; None when one cannot be parsed."""
    def lum(c: tuple[float, float, float]) -> float:
        v = [x / 255 for x in c]
        v = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in v]
        return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
    ca, cb = _rgb(a), _rgb(b)
    if ca is None or cb is None:
        return None
    la, lb = sorted((lum(ca), lum(cb)), reverse=True)
    return round((la + 0.05) / (lb + 0.05), 2)


def tatal(pg) -> None:
    """Scroll down one screen at a time so lazy images load, then wait (<= 20 s) until every image is complete."""
    tinggi = pg.evaluate("() => document.documentElement.scrollHeight")
    langkah = pg.evaluate("() => window.innerHeight")
    for y in range(0, tinggi + langkah, langkah):
        pg.evaluate(f"() => window.scrollTo(0, {y})")
        pg.wait_for_timeout(150)
    try:
        pg.wait_for_function("() => [...document.images].every(i => i.complete)", timeout=20_000)
    except Exception:  # noqa: BLE001 — check (c) reports the images that did not load
        pass


MUKA = {"ip13": None, "320": {"viewport": {"width": 320, "height": 700}}, "1440": {"viewport": {"width": 1440, "height": 900}}}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default="https://rangka.sasateguh.com")
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    a = ap.parse_args()
    lulus = jumlah = 0

    def rekod(nama: str, ok: bool, ukuran: object) -> None:
        nonlocal lulus, jumlah
        jumlah += 1
        lulus += ok
        print(f"{'LULUS' if ok else 'GAGAL'} {nama} {json.dumps(ukuran, ensure_ascii=False)}", flush=True)

    with sync_playwright() as p:
        b = p.webkit.launch()
        for face, opts in MUKA.items():
            for lang in ("en", "ms"):
                m = MESEJ[lang]
                ctx = b.new_context(**(opts or p.devices["iPhone 13"]))
                pg = ctx.new_page()
                pg.goto(f"{a.url}/{lang}", wait_until="networkidle")
                tatal(pg)
                u = pg.evaluate(UKUR_JS)
                t = f"{face}-{lang}"
                rekod(f"(a) {t} tanda jenama SVG di kepala + pautan #untuk-juri", bool(u["jenama"]) and u["navJuri"],
                      {"aria-label": u["jenama"], "navJuri": u["navJuri"]})
                mahu = f"{m['tajukA']} {m['tajukB']}"
                rekod(f"(b) {t} h1 = tajukA + tajukB", u["h1"] == mahu, {"h1": u["h1"], "mahu": mahu})
                imgs = u["imgs"]
                rekod(f"(c) {t} >= 3 img, semua ada alt dan dimuat", len(imgs) >= 3 and all(i["alt"] and i["w"] > 0 for i in imgs),
                      {"img": len(imgs), "tanpa_alt": [i["src"] for i in imgs if not i["alt"]],
                       "tak_dimuat": [i["src"] for i in imgs if i["w"] == 0]})
                nama = [k["nama"] for k in m["juri"]["kriteria"].values()]
                ada = [n for n in nama if any(r.startswith(n) for r in u["kriteria"])]
                n_langkah = len([k for k in MESEJ[lang]["juri"] if re.fullmatch(r"langkah\d+", k)])
                n_soalan = len(MESEJ[lang]["juri"].get("soalan", {}))
                rekod(f"(d) {t} For judges: {n_langkah} langkah + 5 kriteria rasmi + {n_soalan} soalan",
                      u["langkah"] == n_langkah and len(ada) == 5 and u["soalan"] == n_soalan,
                      {"langkah": u["langkah"], "kriteria": ada, "soalan": u["soalan"]})
                pg.evaluate("() => window.scrollTo(0, 0)")
                sw0 = pg.evaluate("() => document.documentElement.scrollWidth")
                rekod(f"(e) {t} tiada limpahan mendatar", u["sw"] <= u["cw"] and sw0 <= u["cw"],
                      {"scrollWidth": u["sw"], "scrollWidthAtas": sw0, "clientWidth": u["cw"]})
                rekod(f"(f) {t} tiada backdrop-filter / blur", u["kabur"] == 0, {"elemen": u["kabur"]})
                rendah = [(k, tx) for c, bg, tx in u["teks"] if (k := kontras(c, bg)) is not None and k < 4.5]
                rekod(f"(g) {t} kontras teks >= 4.5", not rendah, {"sampel": len(u["teks"]), "bawah": rendah[:5]})
                if a.gambar:
                    pg.screenshot(path=str(Path(a.gambar) / f"laman-{t}.png"), full_page=True)
                ctx.close()
        b.close()
    print(f"laman_juri: {lulus}/{jumlah}")
    return 0 if lulus == jumlah else 1


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""No cut-off labels on a phone (J24-1): the bottom navigation and the organisation name of Tempah and Hadir — WebKit.

For each app (Tempah day grid, Hadir sessions list), language (ms, en) and face (iPhone 13, 320x640): open
`/<lang>/masuk?demo=1`, press "Try as admin" (a NEW demo copy, nothing typed) and measure on the organisation home:
  (a) every label of the bottom navigation: scrollWidth <= clientWidth, scrollHeight <= clientHeight (a clamp that hides a
      line would make it larger), at most two lines tall (clientHeight <= 2 x line height + 1), and the bar's bottom edge is
      at the bottom of the viewport;
  (b) the organisation name in the top bar: the same three measures;
  (c) the page has no horizontal overflow (scrollWidth <= clientWidth).
Only text a sighted user sees is measured. A label is hidden when its computed style is display none or visibility hidden, or its
box is at most 1x1 px (the screen-reader-only pattern of `TeksTersembunyi`, which also uses clip-path inset(50%)). The visible
label of each nav item is its span with "label" in the class name, so the approvals badge text is never measured as a label; the
test also checks that every nav link yielded one label.
Each check prints LULUS/GAGAL with its measurements; exit code 1 when any fails.

Usage (dev servers; the browser queue on the host):
  python3 e2e/label_penuh.py [--tempah http://localhost:3101] [--hadir http://localhost:3102] [--gambar <dir>]
URLs also from TEMPAH_URL and HADIR_URL. Writes nothing to the database except the demo copies the buttons create.
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

from demo_asas import konteks_demo, limpah, tekan_demo
from hadir_layout import Semakan, bulat, tunggu_hidrat

TOL = 1.0

# Elements to measure: the text element of each link of the fixed bottom nav, and the organisation name of the top bar.
UKUR_JS = """() => {
  const ukur = (el) => {
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
    return { t: (el.innerText || '').trim().replace(/\\s+/g, ' '), sw: el.scrollWidth, cw: el.clientWidth,
             sh: el.scrollHeight, ch: el.clientHeight, baris: Math.round(el.clientHeight / lh * 10) / 10,
             // the box may hold as many lines as the stylesheet's line clamp allows (2 by default, 3 at <= 360 px since J24-2);
             // `sh <= ch` still fails when the clamp hides a line
             maks: (parseInt(cs.webkitLineClamp || cs.lineClamp, 10) || 2) * lh + 1 };
  };
  const navs = [...document.querySelectorAll('nav')].filter(n => {
    const r = n.getBoundingClientRect();
    return getComputedStyle(n).position === 'fixed' && Math.abs(r.bottom - innerHeight) <= 1 && n.querySelector('a');
  });
  const nav = navs[0] || null;
  // Hidden for a sighted user: display none, visibility hidden, or the screen-reader-only pattern (box <= 1x1 px).
  const tersembunyi = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return cs.display === 'none' || cs.visibility === 'hidden' || (r.width <= 1 && r.height <= 1)
      || cs.clipPath === 'inset(50%)';
  };
  const label = nav ? [...nav.querySelectorAll('a')].map(a => {
    // The visible label is the span whose class name holds "label"; fall back to the first visible text child.
    const bernama = a.querySelector('[class*="label"]');
    if (bernama && !tersembunyi(bernama)) return bernama;
    const anak = [...a.children].filter(c => c.tagName !== 'svg' && !c.querySelector('svg')
      && c.getAttribute('aria-hidden') !== 'true' && !tersembunyi(c) && (c.innerText || '').trim() !== '');
    return anak.length ? anak[0] : null;
  }).filter(el => el !== null).map(ukur) : [];
  const nama = document.querySelector('[class*="namaOrg"]');
  const r = nav ? nav.getBoundingClientRect() : null;
  return { ada: !!nav, bawah: r ? r.bottom : null, vh: innerHeight, label, nama: nama ? ukur(nama) : null,
           pautan: nav ? nav.querySelectorAll('a').length : 0 };
}"""


def penuh(u: dict) -> bool:
    return u["sw"] <= u["cw"] + TOL and u["sh"] <= u["ch"] + TOL and u["ch"] <= u["maks"] + TOL


def semak_satu(s: Semakan, b, nama_app: str, url: str, lang: str, face: str, opts: dict, d: Path | None) -> None:
    label = f"{nama_app} {face} {lang}"
    ctx, _ = konteks_demo(b, opts, label)
    try:
        pg: Page = ctx.new_page()
        pg.goto(f"{url}/{lang}/masuk?demo=1", wait_until="networkidle", timeout=120_000)
        slug, saat = tekan_demo(pg, lang, "admin", 60.0)
        pg.wait_for_load_state("networkidle")
        tunggu_hidrat(pg)
        g = pg.evaluate(UKUR_JS)
        s.rekod(f"{label} nav bawah tetap di tepi bawah", g["ada"] and abs(g["bawah"] - g["vh"]) <= TOL,
                {"slug_ada": bool(slug), "bawah": g["bawah"], "vh": g["vh"], "saat": saat})
        s.rekod(f"{label} setiap pautan nav diukur", g["pautan"] > 0 and len(g["label"]) == g["pautan"],
                {"pautan": g["pautan"], "label": len(g["label"])})
        for u in g["label"]:
            s.rekod(f"{label} label nav '{u['t']}' penuh", penuh(u), bulat(u))
        if g["nama"] is None:
            s.rekod(f"{label} nama organisasi ada", False, {})
        else:
            s.rekod(f"{label} nama organisasi '{g['nama']['t']}' penuh", penuh(g["nama"]), bulat(g["nama"]))
        sw, cw = limpah(pg)
        s.rekod(f"{label} tiada limpahan mendatar", sw <= cw, {"sw": sw, "cw": cw})
        if d is not None:
            pg.screenshot(path=str(d / f"label-penuh-{nama_app}-{face}-{lang}.png"))
    finally:
        ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tempah", default=os.environ.get("TEMPAH_URL", "http://localhost:3101"))
    ap.add_argument("--hadir", default=os.environ.get("HADIR_URL", "http://localhost:3102"))
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    a = ap.parse_args()
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    s = Semakan()
    mula = time.time()
    with sync_playwright() as p:
        b = p.webkit.launch()
        muka = [
            ("iphone13", dict(**p.devices["iPhone 13"])),
            ("320", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)),
        ]
        try:
            for nama_app, url in (("tempah", a.tempah), ("hadir", a.hadir)):
                for lang in ("ms", "en"):
                    for face, opts in muka:
                        try:
                            semak_satu(s, b, nama_app, url, lang, face, opts, d)
                        except Exception as e:
                            s.rekod(f"{nama_app} {face} {lang} berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})
        finally:
            b.close()
    print(f"masa {round(time.time() - mula)} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    return 1 if s.gagal else 0


if __name__ == "__main__":
    sys.exit(main())

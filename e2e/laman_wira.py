#!/usr/bin/env python3
"""The laman hero and Receipts (J16), in WebKit: 1440x900, iPhone 13 and 320x700, BM and EN.

Each check prints LULUS/GAGAL with its measurements:
  (h) 1440x900 only, page at the top: the bottom edge of the Tempah desktop picture is at y <= 900 (the product is
      whole on the first screen; before J16 it started at y = 541);
  (i) every X-ray-off hero picture (`*-tanpa.webp`) has its X-ray-on twin (same file name without `-tanpa`) in the
      same box (same left/top/width/height within 1 px); exactly one of the two carries a non-empty alt and the other
      is alt="" + aria-hidden="true"; at least 2 such pairs (browser + phone);
  (j) motion: the hero pictures have CSS animations whose keyframes touch only opacity/transform, with a finite
      iteration count; after finishing them, the picture on top at the centre of each pair is the X-ray-on frame,
      fully opaque;
  (k) prefers-reduced-motion: reduce: no running animation on the hero pictures and the X-ray-on frame is the
      picture on top, fully opaque;
  (l) For judges has a Receipts table: one row per `resit` entry of apps/laman/konfig.json, each row links to
      `pautan.repo` + /tree/main/ or /blob/main/ + its source path, and shows the number read from
      apps/laman/src/lib/angka.json or packages/aplikasi/src/xray/peratus.json, formatted for the page language;
  (m) no horizontal overflow (scrollWidth <= clientWidth) at the top and after scrolling to the bottom.
Screenshots of the first screen go to --gambar or $AUTOPILOT_BUKTI_DIR as wira-<face>-<lang>[-gerak-kurang].png.

Usage: python3 e2e/laman_wira.py [--url https://rangka.sasateguh.com]
Final line "laman_wira: <passed>/<total>"; exit code 1 when a check fails.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

AKAR = Path(__file__).resolve().parent.parent
KONFIG = json.loads((AKAR / "apps/laman/konfig.json").read_text())
ANGKA = json.loads((AKAR / "apps/laman/src/lib/angka.json").read_text())
PERATUS = json.loads((AKAR / "packages/aplikasi/src/xray/peratus.json").read_text())
MUKA = {"1440": {"viewport": {"width": 1440, "height": 900}}, "ip13": None, "320": {"viewport": {"width": 320, "height": 700}}}

PASANGAN_JS = """() => {
  const kotak = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
  const atas = (pasang) => {
    pasang.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = pasang.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const img = document.elementsFromPoint(x, y).find(e => e.tagName === 'IMG');
    return img ? { src: img.getAttribute('src'), opacity: getComputedStyle(img).opacity } : null;
  };
  return [...document.querySelectorAll('img[src*="-tanpa."]')].map(off => {
    const srcOn = off.getAttribute('src').replace('-tanpa.', '.');
    const on = [...off.parentElement.querySelectorAll('img')].find(i => i.getAttribute('src') === srcOn) || null;
    const anim = (e) => e.getAnimations().map(a => ({
      props: [...new Set(a.effect.getKeyframes().flatMap(k => Object.keys(k)
        .filter(p => !['offset', 'computedOffset', 'easing', 'composite'].includes(p))))],
      iter: a.effect.getTiming().iterations, state: a.playState }));
    return {
      off: off.getAttribute('src'), on: on ? srcOn : null,
      kotakOff: kotak(off), kotakOn: on ? kotak(on) : null,
      altOff: off.getAttribute('alt'), altOn: on ? on.getAttribute('alt') : null,
      ariaOff: off.getAttribute('aria-hidden'), ariaOn: on ? on.getAttribute('aria-hidden') : null,
      anim: [...anim(off), ...(on ? anim(on) : [])],
      atas: atas(off),
    };
  });
}"""
# (the scrolls above happen after the box measurements; callers scroll back to the top when they need it)

HABIS_JS = """() => { for (const i of document.querySelectorAll('img')) for (const a of i.getAnimations()) a.finish(); }"""

RESIT_JS = """(nilai) => {
  const juri = document.querySelector('#untuk-juri');
  if (!juri) return null;
  const jadual = [...juri.querySelectorAll('table')].filter(t => t.querySelector('a[href]'));
  if (jadual.length === 0) return [];
  return [...jadual[jadual.length - 1].querySelectorAll('tbody tr')].map(r => ({
    teks: r.innerText.replace(/\\s+/g, ' ').trim(),
    href: (r.querySelector('a[href]') || {}).href || null }));
}"""

LIMPAH_JS = "() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]"


def nilai_resit(kunci: str) -> float:
    if kunci in ANGKA:
        return ANGKA[kunci]
    for app, a in PERATUS.items():
        if kunci.lower().endswith(app):
            return a["peratusRangka"]
    raise KeyError(kunci)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default="https://rangka.sasateguh.com")
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    a = ap.parse_args()
    lulus = jumlah = 0
    resit = KONFIG.get("resit", [])
    repo = KONFIG["pautan"]["repo"]

    def rekod(nama: str, ok: bool, ukuran: object) -> None:
        nonlocal lulus, jumlah
        jumlah += 1
        lulus += bool(ok)
        print(f"{'LULUS' if ok else 'GAGAL'} {nama} {json.dumps(ukuran, ensure_ascii=False)}", flush=True)

    def foto(pg, nama: str) -> None:
        if a.gambar:
            pg.screenshot(path=str(Path(a.gambar) / f"{nama}.png"))

    with sync_playwright() as p:
        b = p.webkit.launch()
        for face, opts in MUKA.items():
            for lang in ("en", "ms"):
                t = f"{face}-{lang}"
                base = opts or p.devices["iPhone 13"]
                ctx = b.new_context(**base)
                pg = ctx.new_page()
                pg.goto(f"{a.url}/{lang}", wait_until="networkidle")
                pg.evaluate("() => window.scrollTo(0, 0)")
                if face == "1440":
                    bawah = pg.evaluate("""() => Math.max(-1, ...[...document.querySelectorAll('img[src*="tempah-1440"]')]
                        .map(i => i.getBoundingClientRect().bottom))""")
                    rekod(f"(h) {t} gambar Tempah desktop penuh dalam skrin pertama (bawah <= 900)", 0 < bawah <= 900,
                          {"bawah_px": round(bawah, 1)})
                pas = pg.evaluate(PASANGAN_JS)
                sama = all(x["kotakOn"] and all(abs(u - v) <= 1 for u, v in zip(x["kotakOff"], x["kotakOn"])) for x in pas)
                alt_ok = all(
                    bool((x["altOff"] or "").strip()) != bool((x["altOn"] or "").strip())
                    and ((x["altOff"] == "" and x["ariaOff"] == "true") or (x["altOn"] == "" and x["ariaOn"] == "true"))
                    for x in pas)
                rekod(f"(i) {t} pasangan X-ray mati/hidup sekotak, satu alt", len(pas) >= 2 and sama and alt_ok,
                      {"pasangan": [[x["off"], x["on"]] for x in pas], "sekotak": sama, "alt": alt_ok})
                pg.evaluate("() => window.scrollTo(0, 0)")
                foto(pg, f"wira-{t}")
                anim = [an for x in pas for an in x["anim"]]
                prop = sorted({pr for an in anim for pr in an["props"]})
                terhingga = all(isinstance(an["iter"], (int, float)) and an["iter"] != float("inf") for an in anim)
                pg.evaluate(HABIS_JS)
                pg.wait_for_timeout(100)
                akhir = pg.evaluate(PASANGAN_JS)
                on_atas = all(x["atas"] and x["atas"]["src"] == x["on"] and float(x["atas"]["opacity"]) >= 0.99 for x in akhir)
                rekod(f"(j) {t} gerak: hanya opacity/transform, terhingga, berakhir pada X-ray hidup",
                      bool(anim) and set(prop) <= {"opacity", "transform"} and terhingga and on_atas,
                      {"animasi": len(anim), "sifat": prop, "terhingga": terhingga,
                       "atas_akhir": [x["atas"] for x in akhir]})
                tatal = pg.evaluate("() => { window.scrollTo(0, document.body.scrollHeight); return 1; }")
                pg.wait_for_timeout(300 * tatal)
                sw, cw = pg.evaluate(LIMPAH_JS)
                pg.evaluate("() => window.scrollTo(0, 0)")
                sw0, _ = pg.evaluate(LIMPAH_JS)
                rekod(f"(m) {t} tiada limpahan mendatar", sw <= cw and sw0 <= cw,
                      {"scrollWidth": sw, "scrollWidthAtas": sw0, "clientWidth": cw})
                baris = pg.evaluate(RESIT_JS) or []
                nombor = pg.evaluate("""([l, v]) => v.map(n => new Intl.NumberFormat(l, {maximumFractionDigits: 2}).format(n))""",
                                     [lang, [nilai_resit(r["kunci"]) for r in resit]])
                semak = []
                for r, n, row in zip(resit, nombor, baris):
                    href = row["href"] or ""
                    semak.append(n in row["teks"] and href.startswith(repo) and href.rstrip("/").endswith(r["sumber"].rstrip("/"))
                                 and ("/tree/main/" in href or "/blob/main/" in href))
                rekod(f"(l) {t} jadual Receipts: satu baris setiap resit, nombor + pautan sumber",
                      bool(resit) and len(baris) == len(resit) and all(semak),
                      {"resit": len(resit), "baris": len(baris), "gagal": [r["kunci"] for r, ok in zip(resit, semak) if not ok]})
                ctx.close()

                ctx = b.new_context(**base, reduced_motion="reduce")
                pg = ctx.new_page()
                pg.goto(f"{a.url}/{lang}", wait_until="networkidle")
                pg.wait_for_timeout(300)
                kur = pg.evaluate(PASANGAN_JS)
                jalan = [an for x in kur for an in x["anim"] if an["state"] == "running"]
                on_atas = bool(kur) and all(x["atas"] and x["atas"]["src"] == x["on"] and float(x["atas"]["opacity"]) >= 0.99
                                            for x in kur)
                rekod(f"(k) {t} gerak dikurangkan: statik, X-ray hidup di atas", not jalan and on_atas,
                      {"animasi_jalan": len(jalan), "atas": [x["atas"] for x in kur]})
                pg.evaluate("() => window.scrollTo(0, 0)")
                foto(pg, f"wira-{t}-gerak-kurang")
                ctx.close()
        b.close()
    print(f"laman_wira: {lulus}/{jumlah}")
    return 0 if lulus == jumlah else 1


if __name__ == "__main__":
    sys.exit(main())

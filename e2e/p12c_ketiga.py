#!/usr/bin/env python3
"""The third app (Pinjam, P12c-2) and the third demo tenant (P12c-1) — WebKit.

Faces: iPhone 13 (ms) and 320x640 (en). Checks, each printed as LULUS/GAGAL with its measurements:
  (a) Pinjam home: HTTP 200, h1 present, a link to /<lang>/barang at least 44 px tall, no horizontal overflow;
  (b) following that link: the catalogue screen shows its h1 and the empty-state title and text from apps/pinjam/mesej/<lang>.json,
      the back link is at least 44 px tall, no horizontal overflow;
  (c) Tempah and Hadir, signed in as the administrator of the THIRD organisation in packages/teras/benih.json: /<lang>/o/<slug>
      answers (no refusal, no 404), the page text contains that organisation's display name (its seed settings `nama`), the
      second organisation's name does not appear, and there is no horizontal overflow;
  (d) Tempah and Hadir, signed in as the jury account (a member of every seeded organisation): the app bar of the third
      organisation and of the first one have different background colours — same code, the colour comes from settings.
Nothing is written to the database (sign-in sessions only).
Usage (through the browser queue on the host; dev servers already running, Tempah/Hadir on a seeded database):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/p12c_ketiga.py [--url-pinjam http://localhost:3103]
      [--url-tempah http://localhost:3106] [--url-hadir http://localhost:3102]
Screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR.
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

from hadir_layout import AKAR, Semakan, baca_json, log_masuk

TINGGI_SENTUH = 44
LIMPAH_JS = "() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })"


def ukur_pautan(pg: Page, selektor: str) -> float | None:
    el = pg.query_selector(selektor)
    return None if el is None else el.evaluate("e => e.getBoundingClientRect().height")


def semak_pinjam(s: Semakan, pg: Page, url: str, lang: str, muka: str, d: Path | None) -> None:
    m = baca_json(AKAR / f"apps/pinjam/mesej/{lang}.json")
    jawab = pg.goto(f"{url}/{lang}", wait_until="networkidle", timeout=180_000)
    pautan = f'a[href$="/{lang}/barang"]'
    tinggi = ukur_pautan(pg, pautan)
    limpah = pg.evaluate(LIMPAH_JS)
    s.rekod(f"(a) pinjam utama {muka}", jawab is not None and jawab.status == 200 and pg.query_selector("h1") is not None
            and tinggi is not None and tinggi >= TINGGI_SENTUH and limpah["sw"] <= limpah["cw"],
            {"http": jawab.status if jawab else None, "tinggiPautan": tinggi, **limpah})
    if d is not None:
        pg.screenshot(path=str(d / f"p12c-pinjam-utama-{muka}.png"), full_page=True)
    if tinggi is None:
        return
    pg.click(pautan)
    pg.wait_for_url(f"**/{lang}/barang", timeout=120_000)
    pg.wait_for_load_state("networkidle")
    teks = pg.inner_text("body")
    b = m["skrin"]["barang"]
    balik = ukur_pautan(pg, f'main a[href$="/{lang}"]')
    limpah = pg.evaluate(LIMPAH_JS)
    ada = {k: v in teks for k, v in {"tajuk": b["tajuk"], "kosongTajuk": b["kosong"]["tajuk"],
                                     "kosongTeks": b["kosong"]["teks"]}.items()}
    s.rekod(f"(b) pinjam katalog {muka}", all(ada.values()) and balik is not None and balik >= TINGGI_SENTUH
            and limpah["sw"] <= limpah["cw"], {**ada, "tinggiBalik": balik, **limpah})
    if d is not None:
        pg.screenshot(path=str(d / f"p12c-pinjam-katalog-{muka}.png"), full_page=True)


def semak_penyewa(s: Semakan, b, opts: dict, apl: str, url: str, lang: str, muka: str, d: Path | None) -> None:
    benih = baca_json(AKAR / "packages/teras/benih.json")
    org, lain = benih["organisasi"][2], benih["organisasi"][1]
    admin = next(a["emel"] for a in org["ahli"] if a["peranan"] == "pentadbir")
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    try:
        sasaran = f"/{lang}/o/{org['slug']}"
        pg.goto(f"{url}{sasaran}", wait_until="networkidle", timeout=180_000)
        log_masuk(pg, admin, benih["kataLaluanDemo"])
        jawab = pg.goto(f"{url}{sasaran}", wait_until="networkidle", timeout=180_000)
        teks = pg.inner_text("body")
        limpah = pg.evaluate(LIMPAH_JS)
        ukuran = {"http": jawab.status if jawab else None, "url": pg.url.replace(url, ""), "nama": org["tetapan"]["nama"] in teks,
                  "namaLain": lain["nama"] in teks, **limpah}
        s.rekod(f"(c) {apl} penyewa ketiga {muka}", ukuran["http"] == 200 and sasaran in pg.url and ukuran["nama"]
                and not ukuran["namaLain"] and limpah["sw"] <= limpah["cw"], ukuran)
        if d is not None:
            pg.screenshot(path=str(d / f"p12c-{apl}-rumah-hantu-{muka}.png"))
    finally:
        ctx.close()
    juri = benih["juri"][0]["emel"]
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    try:
        warna = {}
        for o in (org, benih["organisasi"][0]):
            pg.goto(f"{url}/{lang}/o/{o['slug']}", wait_until="networkidle", timeout=180_000)
            if "/masuk" in pg.url:
                log_masuk(pg, juri, benih["kataLaluanDemo"])
                pg.goto(f"{url}/{lang}/o/{o['slug']}", wait_until="networkidle", timeout=180_000)
            warna[o["slug"]] = pg.evaluate("() => getComputedStyle(document.querySelector('header')).backgroundColor")
        nilai = list(warna.values())
        s.rekod(f"(d) {apl} warna bar ikut tetapan {muka}", len(set(nilai)) == 2 and "" not in nilai, warna)
    finally:
        ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url-pinjam", default=os.environ.get("PINJAM_URL", "http://localhost:3103"))
    ap.add_argument("--url-tempah", default=os.environ.get("TEMPAH_URL", "http://localhost:3106"))
    ap.add_argument("--url-hadir", default=os.environ.get("HADIR_URL", "http://localhost:3102"))
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    a = ap.parse_args()
    d = Path(a.gambar) if a.gambar else None
    s = Semakan()
    with sync_playwright() as p:
        b = p.webkit.launch()
        muka = [("ip13", "ms", p.devices["iPhone 13"]), ("320", "en", {"viewport": {"width": 320, "height": 640}})]
        for nama, lang, opts in muka:
            try:
                ctx = b.new_context(**opts)
                semak_pinjam(s, ctx.new_page(), a.url_pinjam, lang, f"{nama}-{lang}", d)
                ctx.close()
                for apl, url in (("tempah", a.url_tempah), ("hadir", a.url_hadir)):
                    semak_penyewa(s, b, opts, apl, url, lang, f"{nama}-{lang}", d)
            except Exception as e:  # a broken face is a failed check, the other face still runs
                s.rekod(f"muka {nama}-{lang}", False, {"ralat": f"{type(e).__name__}: {e}"[:300]})
        b.close()
    print(f"{s.n - len(s.gagal)}/{s.n} LULUS" + (f"; GAGAL: {', '.join(s.gagal)}" if s.gagal else ""))
    return 1 if s.gagal else 0


if __name__ == "__main__":
    sys.exit(main())

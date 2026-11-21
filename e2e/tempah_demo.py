#!/usr/bin/env python3
"""The 10-second demo on Tempah (demo spec task 17, R1 R3, D1 D5) — WebKit, real form POSTs, no password typed.

Two visitors, each in its own browser context with its own client address (x-forwarded-for, 198.51.100.0/24; printed).
Each check is printed as LULUS/GAGAL with measurements:
  (a) context A (iPhone 13, ms) opens /ms/masuk?demo=1 (as from a laman card), presses the teacher button (kunci `guru`) and
      lands on the org home of a NEW tenant: exactly one new `demo_organisasi` row of this app, its slug is the one in the
      URL, press -> home within --bajet-s; no horizontal overflow;
  (b) A books the first free cell of the first date the day grid offers (title `e2e-demo-<run>`) through the grid UI;
      the DB holds that tempahan in A's organisation;
  (c) context B (320x640, touch, en) opens /en/masuk?demo=1 and presses the admin button (kunci `admin`): a slug different
      from A's, one more tenant; B's grid for the same date does not show A's title, and the DB has no tempahan with
      A's title in B's organisation (D1);
  (d) B goes back to /en/masuk?demo=1 and presses the teacher button: the SAME slug as in (c), no new tenant row (D5).
Button texts, the slug prefix and the button keys come from the repo (packages/aplikasi/demo.lalai.json, packages/teras/mesej).
Cleanup: `pnpm demo:set-semula` on the same database at the end and on SIGTERM (it deletes EVERY demo tenant of it).
Screenshots (--gambar or $AUTOPILOT_BUKTI_DIR): demo-tempah-<step>.png.

Usage (the dev server must run with RANGKA_DEMO_RAHSIA of at least 32 characters on that same database):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/tempah_demo.py --db <db> [--url http://localhost:3106] [--bajet-s 30]
URL also from TEMPAH_URL, database from RANGKA_DB. Exit 2 when the database has no `demo_organisasi` table.
"""

from __future__ import annotations

import argparse
import datetime as dt
import importlib.util
import sys
from pathlib import Path

from playwright.sync_api import Page

from demo_asas import (AKAR, Semakan, bil_tenan, foto, id_tenan, jalan_demo, konteks_demo, langkah, limpah, tanya_ro,
                       tekan_demo, tenan_baharu, tunggu)
from tempah_staf import buka_grid

MASUK_DEMO = "masuk?demo=1"
BANYAK_HARI = 8


def muat_geometri():
    """`tempah-bar-geometri.py` has a hyphen in its name: load it by path (its `main` stays guarded)."""
    spek = importlib.util.spec_from_file_location("tempah_bar_geometri", AKAR / "e2e" / "tempah-bar-geometri.py")
    mod = importlib.util.module_from_spec(spek)
    sys.modules["tempah_bar_geometri"] = mod
    spek.loader.exec_module(mod)
    return mod


def cari_tarikh(pg: Page, url: str, lang: str, slug: str) -> str:
    """The first date, from tomorrow on, whose grid offers a free cell."""
    esok = (dt.datetime.now(dt.timezone(dt.timedelta(hours=8))) + dt.timedelta(days=1)).date()
    for i in range(BANYAK_HARI):
        t = (esok + dt.timedelta(days=i)).isoformat()
        pg.goto(f"{url}/{lang}/o/{slug}?tarikh={t}", wait_until="networkidle", timeout=120_000)
        if pg.locator("tbody button[aria-pressed=false][data-sel]").count():
            return t
    raise RuntimeError(f"tiada tarikh dengan sel bebas dalam {BANYAK_HARI} hari")


def sel_pertama(pg: Page, sel_bebas) -> str:
    for baris in range(pg.locator("tbody tr").count()):
        try:
            return sel_bebas(pg, baris)
        except RuntimeError:
            continue
    raise RuntimeError("tiada sel bebas dalam grid")


def bil_tempahan(db: Path, org_id: str, tajuk: str) -> int:
    return tanya_ro(db, "SELECT count(*) FROM tempahan WHERE organisasi_id = ? AND tajuk = ?", org_id, tajuk)[0][0]


def semak_tenan(s: Semakan, a, label: str, tanda: str, sebelum: set[str], slug: str, saat: float) -> dict | None:
    baru = tenan_baharu(a.db, sebelum)
    lulus = (len(baru) == 1 and baru[0]["slug"] == slug and baru[0]["aplikasi"] == "tempah" and saat <= a.bajet_s)
    s.rekod(f"({tanda}) {label} tekan -> rumah organisasi tenan baharu (tepat satu baris demo_organisasi)", lulus,
            {"slug": slug, "saat": saat, "bajet_s": a.bajet_s, "baris_baharu": len(baru),
             "aplikasi": [x["aplikasi"] for x in baru], "slug_db": [x["slug"] for x in baru]})
    return baru[0] if len(baru) == 1 else None


def langkah_a(s: Semakan, b, p, a, d, run: int, h: dict) -> None:
    ctx, _ip = konteks_demo(b, dict(**p.devices["iPhone 13"]), "A")
    h["ctx_a"] = ctx
    pg = ctx.new_page()
    sebelum = id_tenan(a.db)
    pg.goto(f"{a.url}/ms/{MASUK_DEMO}", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(pg, "ms", "guru", a.bajet_s)
    pg.wait_for_load_state("networkidle")
    tenan = semak_tenan(s, a, "A iphone13-ms", "a", sebelum, slug, saat)
    sw, cw = limpah(pg)
    s.rekod("(a) A iphone13-ms rumah organisasi tanpa limpahan mendatar", sw <= cw, {"sw": sw, "cw": cw})
    foto(pg, d, "demo-tempah-a-rumah")
    h.update(pg_a=pg, slug_a=slug, org_a=tenan["id"] if tenan else None)


def langkah_b(s: Semakan, a, d, run: int, h: dict) -> None:
    geo = muat_geometri()
    tarikh = cari_tarikh(h["pg_a"], a.url, "ms", h["slug_a"])
    tajuk = f"e2e-demo-{run}"
    pg = buka_grid(h["ctx_a"], a.url, "ms", h["slug_a"], tarikh)
    kunci = sel_pertama(pg, geo.sel_bebas)
    geo.ketuk(pg, kunci)
    pg.fill("form[aria-label] input", tajuk)
    pg.locator("form[aria-label] button[type=submit]").click()
    pg.wait_for_selector("form[aria-label]", state="detached", timeout=30_000)
    ada = tunggu(lambda: bil_tempahan(a.db, h["org_a"], tajuk) == 1, 15)
    s.rekod("(b) A tempah sel bebas pertama melalui grid; baris tempahan dalam organisasi A", ada,
            {"tarikh": tarikh, "sel": kunci, "tajuk": tajuk, "baris_dalam_A": bil_tempahan(a.db, h["org_a"], tajuk)})
    foto(pg, d, "demo-tempah-b-tempah")
    h.update(tarikh=tarikh, tajuk=tajuk)


def langkah_c(s: Semakan, b, a, d, h: dict) -> None:
    opts = dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx, _ip = konteks_demo(b, opts, "B")
    h["ctx_b"] = ctx
    pg = ctx.new_page()
    sebelum = id_tenan(a.db)
    pg.goto(f"{a.url}/en/{MASUK_DEMO}", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(pg, "en", "admin", a.bajet_s)
    pg.wait_for_load_state("networkidle")
    tenan = semak_tenan(s, a, "B 320-en", "c", sebelum, slug, saat)
    pg.goto(f"{a.url}/en/o/{slug}?tarikh={h['tarikh']}", wait_until="networkidle", timeout=120_000)
    isi = pg.inner_text("body") + pg.content()
    org_b = tenan["id"] if tenan else None
    dalam_b = bil_tempahan(a.db, org_b, h["tajuk"]) if org_b else -1
    dalam_a = bil_tempahan(a.db, h["org_a"], h["tajuk"])
    s.rekod("(c) B tenan lain, grid tarikh sama tanpa tajuk A, DB tiada tempahan itu dalam organisasi B (D1)",
            slug != h["slug_a"] and pg.locator("main").count() == 1 and h["tajuk"] not in isi
            and dalam_b == 0 and dalam_a == 1 and bil_tenan(a.db) >= 2,
            {"slug_a": h["slug_a"], "slug_b": slug, "baris_grid": pg.locator("tbody tr").count(),
             "tajuk_A_dalam_halaman_B": h["tajuk"] in isi, "tempahan_A_dalam_B": dalam_b, "tempahan_A_dalam_A": dalam_a})
    foto(pg, d, "demo-tempah-c-tenan-b")
    h.update(pg_b=pg, slug_b=slug)


def langkah_d(s: Semakan, a, d, h: dict) -> None:
    pg = h["pg_b"]
    sebelum = id_tenan(a.db)
    pg.goto(f"{a.url}/en/{MASUK_DEMO}", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(pg, "en", "guru", a.bajet_s)
    pg.wait_for_load_state("networkidle")
    baru = tenan_baharu(a.db, sebelum)
    s.rekod("(d) B tekan butang guru dengan sesi hidup: slug SAMA seperti (c), tiada baris tenan baharu (D5)",
            slug == h["slug_b"] and not baru and saat <= a.bajet_s,
            {"slug": slug, "slug_c": h["slug_b"], "saat": saat, "baris_baharu": len(baru)})
    foto(pg, d, "demo-tempah-d-guna-semula")


def semak(s: Semakan, b, p, a: argparse.Namespace, d: Path | None, run: int) -> None:
    h: dict = {}
    try:
        langkah(s, "(a)", lambda: langkah_a(s, b, p, a, d, run, h))
        if h.get("org_a"):
            langkah(s, "(b)", lambda: langkah_b(s, a, d, run, h))
        if "tajuk" in h:
            langkah(s, "(c)", lambda: langkah_c(s, b, a, d, h))
        if "pg_b" in h:
            langkah(s, "(d)", lambda: langkah_d(s, a, d, h))
    finally:
        for k in ("ctx_a", "ctx_b"):
            if k in h:
                h[k].close()


def main() -> int:
    return jalan_demo(__doc__, "http://localhost:3106", "TEMPAH_URL", semak)


if __name__ == "__main__":
    sys.exit(main())

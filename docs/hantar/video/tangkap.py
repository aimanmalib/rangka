#!/usr/bin/env python3
"""Real screens for the demo video (P15) — WebKit, fictional seed data, LOCAL dev servers on a throw-away database copy.

Why local: the booking clash needs two browser tabs of one user and the attendance count needs several people checking in;
the live demo allows two "Try as" presses per IP. Nothing here touches the deployed demo.

Setup (once per capture; the database is a fresh seed, deleted afterwards — never the demo database):
  RANGKA_DB_URL=file:$PWD/state/video/demo.db pnpm seed
  (cd apps/tempah && RANGKA_DB_URL=… BETTER_AUTH_URL=http://localhost:3156 npx next dev -H 127.0.0.1 -p 3156) &
  (cd apps/hadir  && RANGKA_DB_URL=… BETTER_AUTH_URL=http://localhost:3152 npx next dev -H 127.0.0.1 -p 3152) &
Run (browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 docs/hantar/video/tangkap.py --db state/video/demo.db

Writes PNGs to docs/hantar/video/work/aset/ (git-ignored). The other scenes reuse the gallery's raw screens
(`scripts/galeri/tangkap.py` → state/galeri/mentah) and the recorded Kiro run; `bina.sh` copies those in.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import re
import sqlite3
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

AKAR = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(AKAR / "e2e"))
from hadir_asas import hidrat_borang
from hadir_layout import log_masuk
from playwright.sync_api import Page, sync_playwright

_spec = importlib.util.spec_from_file_location("geo", AKAR / "e2e/tempah-bar-geometri.py")
geo = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(geo)

KONFIG = json.loads((Path(__file__).parent / "tangkap.json").read_text())
BENIH = json.loads((AKAR / "packages/teras/benih.json").read_text())
ORG = BENIH["organisasi"][0]
SLUG, KATA = ORG["slug"], BENIH["kataLaluanDemo"]
EMEL = {}
for a in ORG["ahli"]:
    EMEL.setdefault(a["peranan"], []).append(a["emel"])
KELUAR = Path(__file__).parent / "work/aset"


def mesej(app: str) -> dict:
    return json.loads((AKAR / f"apps/{app}/mesej/en.json").read_text())


def tanya(db: Path, sql: str, *arg) -> list[tuple]:
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as c:
        return c.execute(sql, arg).fetchall()


def kod_terkini(db: Path, sid: str, had_s: float = 60.0) -> str:
    """Newest code of the sesi; the app writes a code window lazily (when the projector asks), so wait for the row."""
    tamat = time.time() + had_s
    while True:
        r = tanya(db, "SELECT kod FROM kod_tetingkap WHERE sesi_id = ? ORDER BY tetingkap DESC LIMIT 1", sid)
        if r:
            return r[0][0]
        if time.time() > tamat:
            raise RuntimeError(f"no code row for sesi {sid} after {had_s} s")
        time.sleep(0.5)


def hari_bekerja() -> str:
    d = datetime.now(tz=timezone.utc).date() + timedelta(days=1)
    while d.weekday() >= 5:
        d += timedelta(days=1)
    return d.isoformat()


def gambar(pg: Page, nama: str) -> None:
    pg.add_style_tag(content="nextjs-portal { display: none !important; }")  # the dev server's own badge
    pg.wait_for_timeout(400)
    pg.screenshot(path=str(KELUAR / f"{nama}.png"))
    print("gambar", nama, flush=True)


def tempah(b, peranti: dict, url: str) -> None:
    fon = {**peranti["iPhone 13"], "device_scale_factor": KONFIG["dsf_telefon"]}
    tarikh = hari_bekerja()
    tajuk = KONFIG["tempah"]["tajuk"]
    m = mesej("tempah")

    ctx = b.new_context(**fon)
    pg = ctx.new_page()
    pg.goto(f"{url}/en/masuk", wait_until="networkidle", timeout=180_000)
    gambar(pg, "masuk-tempah")
    ctx.close()

    ctx, pg = geo.masuk(b, fon, url, "en", SLUG, tarikh, EMEL["staf"][0], KATA)
    gambar(pg, "tempah-grid")
    pg_b = geo.tempah_staf.buka_grid(ctx, url, "en", SLUG, tarikh)
    pg.evaluate("window.scrollTo(0, 0)")
    k = geo.sel_bebas(pg, KONFIG["tempah"]["baris"])
    geo.ketuk(pg, k)
    geo.ketuk(pg, geo.seterusnya(k))
    pg.fill("form[aria-label] input", tajuk)
    pg.wait_for_timeout(500)
    gambar(pg, "tempah-pilih")
    pg.locator("form[aria-label] button[type=submit]").click()
    pg.wait_for_selector("form[aria-label]", state="detached", timeout=60_000)
    pg.wait_for_timeout(1500)
    gambar(pg, "tempah-hantar")

    # The second tab was opened before the booking: it still shows the slot free. Same slot -> clash.
    pg_b.evaluate("window.scrollTo(0, 0)")
    geo.ketuk(pg_b, k)
    pg_b.fill("form[aria-label] input", KONFIG["tempah"]["tajuk_kedua"])
    pg_b.locator("form[aria-label] button[type=submit]").click()
    pg_b.wait_for_function(
        """([k, lbl]) => { const e = document.querySelector(`[data-sel="${k}"]`); return !!e && e.innerText.includes(lbl); }""",
        arg=[k, geo.label_konflik("en")], timeout=60_000)
    pg_b.evaluate(geo.STABIL_JS, [k, geo.STABIL_BINGKAI, 5000])
    gambar(pg_b, "tempah-bertindih")
    pg_b.close()

    ctx_a, pa = geo.masuk(b, fon, url, "en", SLUG, tarikh, EMEL["pentadbir"][0], KATA)
    pa.goto(f"{url}/en/o/{SLUG}/kelulusan", wait_until="networkidle", timeout=180_000)
    pa.wait_for_function("() => [...document.querySelectorAll('main button')].every(b => "
                         "Object.keys(b).some(k => k.startsWith('__react')))", timeout=60_000)
    baris = pa.locator("li", has=pa.locator(f"text={tajuk}")).last
    # The request in the middle of the screen with its buttons, so the viewer can read which one is approved.
    baris.evaluate("e => e.scrollIntoView({block: 'center'})")
    gambar(pa, "tempah-kelulusan")
    baris.get_by_role("button", name=m["tempah"]["tindakan"]["lulus"], exact=True).click()
    pa.wait_for_function("(t) => document.body.innerText.includes(t)",
                         arg=m["tempah"]["tindakan"]["berjaya"]["diluluskan"], timeout=60_000)
    pa.wait_for_timeout(800)
    # The same booking now sits under "Approved, not started": that heading at the top, under the app bar.
    pa.get_by_role("heading", name=m["tempah"]["kelulusan"]["akanDatang"], exact=True).evaluate(
        "e => { e.scrollIntoView({block: 'start'}); window.scrollBy(0, -80); }")
    pa.wait_for_timeout(400)
    gambar(pa, "tempah-lulus")
    ctx_a.close()

    pg.goto(f"{url}/en/o/{SLUG}?tarikh={tarikh}", wait_until="networkidle", timeout=180_000)
    pg.wait_for_selector("tbody tr", timeout=60_000)
    pg.wait_for_timeout(800)
    gambar(pg, "tempah-grid-lulus")
    ctx.close()

    # Same screen in Malay (the language switch scene).
    ctx, pg = geo.masuk(b, fon, url, "ms", SLUG, tarikh, EMEL["staf"][0], KATA)
    gambar(pg, "tempah-grid-ms")
    ctx.close()


def hadir(b, peranti: dict, url: str, db: Path) -> None:
    fon = {**peranti["iPhone 13"], "device_scale_factor": KONFIG["dsf_telefon"]}
    desk = {"viewport": KONFIG["desktop"], "device_scale_factor": KONFIG["dsf_desktop"]}
    m = mesej("hadir")

    ctx = b.new_context(**fon)
    pg = ctx.new_page()
    pg.goto(f"{url}/en/masuk", wait_until="networkidle", timeout=180_000)
    gambar(pg, "masuk-hadir")
    ctx.close()

    ctx_s = b.new_context(**desk)
    ps = ctx_s.new_page()
    ps.goto(f"{url}/en/masuk", wait_until="networkidle", timeout=180_000)
    log_masuk(ps, EMEL["staf"][0], KATA)
    ps.goto(f"{url}/en/o/{SLUG}/sesi/baharu", wait_until="networkidle", timeout=180_000)
    hidrat_borang(ps)
    ps.get_by_label(m["hadir"]["buka"]["tajukMedan"], exact=True).fill(KONFIG["hadir"]["tajuk"])
    ps.get_by_role("button", name=m["hadir"]["buka"]["hantar"], exact=True).click()
    ps.wait_for_url(re.compile(r"/sesi/[^/]+/paparan$"), timeout=120_000)
    sid = re.search(r"/sesi/([^/]+)/paparan$", ps.url).group(1)
    # Every person signs in and opens the check-in form first, so the check-ins happen inside one code window.
    orang = []
    for emel in EMEL["pengguna"][: KONFIG["hadir"]["orang"]]:
        ctx = b.new_context(**fon)
        pg = ctx.new_page()
        pg.goto(f"{url}/en/masuk", wait_until="networkidle", timeout=180_000)
        log_masuk(pg, emel, KATA)
        pg.goto(f"{url}/en/o/{SLUG}/hadir/{sid}", wait_until="networkidle", timeout=180_000)
        pg.wait_for_selector("main form input", timeout=60_000)
        hidrat_borang(pg)
        orang.append((ctx, pg))

    def kod_baharu(lama: str | None) -> str:
        """Wait until the projector shows a code other than `lama` (the newest code row, on screen); return it."""
        had = time.time() + 90
        while time.time() < had:
            kod = kod_terkini(db, sid)
            if kod != lama and kod in ps.locator("main").inner_text().replace(" ", ""):
                return kod
            ps.wait_for_timeout(500)
        raise RuntimeError("the projector did not show a new code within 90 s")

    kod_a = kod_baharu(None)
    ps.wait_for_timeout(1000)
    gambar(ps, "hadir-proj-0")          # code A, nobody present
    kod_b = kod_baharu(kod_a)          # the code changes (rotation is a setting, 30 s default)
    ps.wait_for_timeout(800)
    gambar(ps, "hadir-proj-putar")      # code B, nobody present
    for i, (ctx, pg) in enumerate(orang):
        pg.locator("main form input").fill(kod_b)
        if i == 0:
            gambar(pg, "hadir-kod")     # the phone types the code the projector shows
        pg.locator("main form button[type=submit]").click()
        pg.wait_for_selector('[data-hasil="berjaya"]', timeout=60_000)
        if i == 0:
            pg.wait_for_timeout(400)
            gambar(pg, "hadir-berjaya")
            ps.wait_for_timeout(KONFIG["hadir"]["tunggu_kiraan_ms"])
            gambar(ps, "hadir-proj-1")
        ctx.close()
    ps.wait_for_timeout(KONFIG["hadir"]["tunggu_kiraan_ms"])
    gambar(ps, "hadir-proj-3")
    ctx_s.close()


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--db", required=True)
    a.add_argument("--url-tempah", default="http://localhost:3156")
    a.add_argument("--url-hadir", default="http://localhost:3152")
    a.add_argument("--sahaja", default="tempah,hadir")
    h = a.parse_args()
    KELUAR.mkdir(parents=True, exist_ok=True)
    pilih = set(h.sahaja.split(","))
    with sync_playwright() as p:
        b = p.webkit.launch()
        if "tempah" in pilih:
            tempah(b, p.devices, h.url_tempah)
        if "hadir" in pilih:
            hadir(b, p.devices, h.url_hadir, Path(h.db))
        b.close()
    print("ok", sorted(x.name for x in KELUAR.glob("*.png")))


if __name__ == "__main__":
    main()

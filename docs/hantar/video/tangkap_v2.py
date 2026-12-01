#!/usr/bin/env python3
"""Real screens for video v2 (J6) from the LIVE demo — WebKit, the public "Try as" buttons, nothing typed but a session title.

Why live (v1 used local dev servers): the attendance scene must show the production address, hadir-rangka.sasateguh.com.
Each run starts three demo tenants (one Tempah, two contexts on one Hadir tenant share its cookies), within the demo's own
rate limit (packages/aplikasi/demo.lalai.json `had`); the demo deletes them after its lifetime, as it does for any visitor.

  python3 docs/hantar/video/tangkap_v2.py        (through the host's browser queue)

Writes docs/hantar/video/work/aset/v2-*.png (git-ignored):
  v2-tempah-fon, v2-tempah-fon-xray        Tempah on a phone, signed in as the demo teacher, then with X-ray on
  v2-hadir-proj-0, -putar, -1              the projector: code A, the code changes, one person present
  v2-hadir-kod, v2-hadir-berjaya           the phone types the code on the projector, then the success state
  v2-hadir-fon-xray                        Hadir on a phone with X-ray on (taken last: the app remembers the toggle)
Values (titles, scale factors) come from tangkap.json.
"""

from __future__ import annotations

import json
import re
import sys
import time
from pathlib import Path

AKAR = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(AKAR / "e2e"))
from demo_asas import tekan_demo  # noqa: E402
from hadir_aliran import SEMASA_JS  # noqa: E402
from hadir_asas import hidrat_borang  # noqa: E402
from playwright.sync_api import Page, sync_playwright  # noqa: E402

KONFIG = json.loads((Path(__file__).parent / "tangkap.json").read_text())
V2 = KONFIG["v2"]
KELUAR = Path(__file__).parent / "work/aset"


def gambar(pg: Page, nama: str) -> None:
    pg.wait_for_timeout(600)
    pg.screenshot(path=str(KELUAR / f"{nama}.png"))
    print("gambar", nama, flush=True)


def xray_hidup(pg: Page) -> None:
    pg.wait_for_selector("[data-xray-label]", timeout=30_000)
    pg.wait_for_timeout(1500)


def tempah(b, fon: dict) -> None:
    ctx = b.new_context(**fon)
    pg = ctx.new_page()
    pg.goto(f"{V2['tempah']}/en/masuk?demo=1", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(pg, "en", "guru", 60)
    print("tempah demo", round(saat, 1), "s", flush=True)
    pg.wait_for_selector("tbody tr", timeout=60_000)
    gambar(pg, "v2-tempah-fon")
    pg.goto(f"{pg.url.split('?')[0]}?xray=1", wait_until="networkidle", timeout=120_000)
    xray_hidup(pg)
    gambar(pg, "v2-tempah-fon-xray")
    ctx.close()


def kod_skrin(pg: Page, n: int) -> str:
    pg.wait_for_function(SEMASA_JS, arg=n, timeout=60_000)
    return pg.evaluate("() => document.querySelector('[data-kod]').textContent.trim()")


def hadir(b, fon: dict) -> None:
    desk = {"viewport": KONFIG["desktop"], "device_scale_factor": KONFIG["dsf_desktop"]}
    h = json.loads((AKAR / "apps/hadir/mesej/en.json").read_text())["hadir"]

    cs = b.new_context(**desk)
    ps = cs.new_page()
    ps.goto(f"{V2['hadir']}/en/masuk?demo=1", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(ps, "en", "admin", 60)
    print("hadir demo", round(saat, 1), "s", flush=True)
    ps.goto(f"{V2['hadir']}/en/o/{slug}/sesi/baharu", wait_until="networkidle", timeout=120_000)
    hidrat_borang(ps)
    ps.get_by_label(h["buka"]["tajukMedan"], exact=True).fill(KONFIG["hadir"]["tajuk"])
    ps.get_by_role("button", name=h["buka"]["hantar"], exact=True).click()
    ps.wait_for_url(re.compile(r"/sesi/[^/]+/paparan$"), timeout=120_000)
    sid = re.search(r"/sesi/([^/]+)/paparan$", ps.url).group(1)
    ps.wait_for_selector("[data-kod]", timeout=60_000)
    n = len(ps.evaluate("() => document.querySelector('[data-kod]').textContent.trim()"))

    # The same person on a phone (the demo admin is a member, and any member can check in): the check-in form first.
    cf = b.new_context(**fon, storage_state=cs.storage_state())
    pf = cf.new_page()
    pf.goto(f"{V2['hadir']}/en/o/{slug}/hadir/{sid}", wait_until="networkidle", timeout=120_000)
    pf.wait_for_selector("main form input", timeout=60_000)
    hidrat_borang(pf)

    kod_a = kod_skrin(ps, n)
    gambar(ps, "v2-hadir-proj-0")
    had = time.time() + 120
    while time.time() < had:
        kod_b = kod_skrin(ps, n)
        if kod_b != kod_a:
            break
        ps.wait_for_timeout(500)
    else:
        raise RuntimeError("the projector code did not change within 120 s")
    gambar(ps, "v2-hadir-proj-putar")
    pf.locator("main form input").fill(kod_b)
    gambar(pf, "v2-hadir-kod")
    pf.locator("main form button[type=submit]").click()
    pf.wait_for_selector('[data-hasil="berjaya"]', timeout=60_000)
    gambar(pf, "v2-hadir-berjaya")
    ps.wait_for_timeout(KONFIG["hadir"]["tunggu_kiraan_ms"])
    gambar(ps, "v2-hadir-proj-1")
    print("projector url", ps.url.replace(slug, "…").replace(sid, "…"), flush=True)

    pf.goto(f"{V2['hadir']}/en/o/{slug}?xray=1", wait_until="networkidle", timeout=120_000)
    xray_hidup(pf)
    gambar(pf, "v2-hadir-fon-xray")
    cf.close()
    cs.close()


def main() -> None:
    KELUAR.mkdir(parents=True, exist_ok=True)
    sahaja = set(sys.argv[1].split(",")) if len(sys.argv) > 1 else {"tempah", "hadir"}
    with sync_playwright() as p:
        b = p.webkit.launch()
        fon = {**p.devices["iPhone 13"], "device_scale_factor": KONFIG["dsf_telefon"]}
        if "tempah" in sahaja:
            tempah(b, fon)
        if "hadir" in sahaja:
            hadir(b, fon)
        b.close()
    print("ok", sorted(x.name for x in KELUAR.glob("v2-*.png")))


if __name__ == "__main__":
    main()

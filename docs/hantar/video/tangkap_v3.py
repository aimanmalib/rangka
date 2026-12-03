#!/usr/bin/env python3
"""Real screens for video v3 from the LIVE demo — WebKit iPhone 13, the public demo buttons; nothing is typed.

Why v3 recaptures: the v2 phone grid was taken after the school's last slot of the day, so every visible cell read
"Not bookable" (a past slot is not bookable, apps/tempah/src/domain/slot.ts). v3 opens the next day of the date strip whose
grid has Free cells (all its slots are still ahead), and adds the beat of Tempah's third demo button, "Try the haunted house".

  ~/ops/autopilot/bin/ujian-pelayar.sh python3 docs/hantar/video/tangkap_v3.py [tempah,hadir,hantu]

Writes docs/hantar/video/work/aset/ (git-ignored):
  v3-tempah-fon, v3-tempah-fon-xray   Tempah signed in as the demo teacher, on that day; then X-ray on
  v3-hadir-fon-xray                   Hadir signed in as the demo admin, X-ray on (its label shows the build's skeleton share)
  v3-masuk-hantu                      Tempah's sign-in page (?demo=1) with its three demo buttons
  v3-hantu-atas, v3-hantu-grid        the private copy that "Try the haunted house" makes: the top of its day page, then its grid
  kotak.json                          boxes for the stage (CSS px of the capture): the haunted-house button, the X-ray table label
Presses: one demo button per part (three in all), inside the demo's own rate limit; the demo deletes the copies after their
lifetime, as it does for any visitor. Values (button keys, scroll offsets) come from tangkap.json `v3`.
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
from urllib.parse import urlencode

AKAR = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(AKAR / "e2e"))
from demo_asas import cari_butang, tekan_demo  # noqa: E402
from playwright.sync_api import Page, sync_playwright  # noqa: E402

SINI = Path(__file__).parent
KONFIG = json.loads((SINI / "tangkap.json").read_text())
V2, V3 = KONFIG["v2"], KONFIG["v3"]
KELUAR = SINI / "work/aset"
KOTAK = KELUAR / "kotak.json"
MESEJ_TEMPAH = json.loads((AKAR / "apps/tempah/mesej/en.json").read_text())["tempah"]


def gambar(pg: Page, nama: str) -> None:
    pg.wait_for_timeout(700)
    pg.screenshot(path=str(KELUAR / f"{nama}.png"))
    print("gambar", nama, flush=True)


def simpan_kotak(kunci: str, nilai: dict) -> None:
    d = json.loads(KOTAK.read_text()) if KOTAK.exists() else {}
    d[kunci] = nilai
    KOTAK.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n")
    print("kotak", kunci, nilai, flush=True)


def kotak_el(pg: Page, loc) -> dict:
    b = loc.bounding_box()
    return {k: round(v, 1) for k, v in b.items()}


def xray_hidup(pg: Page) -> None:
    pg.wait_for_selector("[data-xray-label]", timeout=30_000)
    pg.wait_for_timeout(1500)


def ada_bebas(pg: Page) -> int:
    """Cells of the visible grid that read Free (the message `tempah.slot.kosong`)."""
    teks = MESEJ_TEMPAH["slot"]["kosong"]
    return pg.evaluate("(t) => [...document.querySelectorAll('tbody td')].filter(e => e.innerText.trim() === t).length", teks)


def hari_bebas(pg: Page, asas: str) -> str:
    """The first date after today (in the demo's time zone) whose grid shows a Free cell; leaves the page on it."""
    d0 = datetime.now(ZoneInfo(V3["zon"])).date()
    hari_ini = d0.isoformat()
    for n in range(1, V3["hari_cuba"] + 1):
        t = (d0 + timedelta(days=n)).isoformat()
        pg.goto(f"{asas}?{urlencode({'tarikh': t})}", wait_until="networkidle", timeout=120_000)
        pg.wait_for_selector("main", timeout=60_000)
        if pg.locator("tbody tr").count() and ada_bebas(pg):
            print("hari", t, "Free cells", ada_bebas(pg), flush=True)
            return t
    raise RuntimeError(f"no day with a Free cell within {V3['hari_cuba']} days of {hari_ini}")


def tempah(b, fon: dict) -> None:
    ctx = b.new_context(**fon)
    pg = ctx.new_page()
    pg.goto(f"{V2['tempah']}/en/masuk?demo=1", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(pg, "en", V3["tempah_kunci"], 60, "tempah")
    print("tempah demo", round(saat, 1), "s", flush=True)
    pg.wait_for_selector("tbody tr", timeout=60_000)
    asas = pg.url.split("?")[0]
    t = hari_bebas(pg, asas)
    pg.evaluate("window.scrollTo(0, 0)")
    gambar(pg, "v3-tempah-fon")
    pg.goto(f"{asas}?{urlencode({'tarikh': t, 'xray': 1})}", wait_until="networkidle", timeout=120_000)
    xray_hidup(pg)
    pg.evaluate("window.scrollTo(0, 0)")
    label = pg.locator("[data-xray-label]", has_text=V3["xray_label_cari"]).first
    k = kotak_el(pg, label)
    simpan_kotak("xray_label", {**k, "teks": label.inner_text().strip()})
    print("x-ray labels:", [x.strip() for x in pg.locator("[data-xray-label]").all_inner_texts()], flush=True)
    gambar(pg, "v3-tempah-fon-xray")
    ctx.close()


def hadir(b, fon: dict) -> None:
    ctx = b.new_context(**fon)
    pg = ctx.new_page()
    pg.goto(f"{V2['hadir']}/en/masuk?demo=1", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(pg, "en", V3["hadir_kunci"], 60)
    print("hadir demo", round(saat, 1), "s", flush=True)
    pg.goto(f"{V2['hadir']}/en/o/{slug}?xray=1", wait_until="networkidle", timeout=120_000)
    xray_hidup(pg)
    print("x-ray labels:", [x.strip() for x in pg.locator("[data-xray-label]").all_inner_texts()], flush=True)
    gambar(pg, "v3-hadir-fon-xray")
    ctx.close()


def hantu(b, fon: dict) -> None:
    ctx = b.new_context(**fon)
    pg = ctx.new_page()
    pg.goto(f"{V2['tempah']}/en/masuk?demo=1", wait_until="networkidle", timeout=120_000)
    butang, teks = cari_butang(pg, "en", V3["hantu_kunci"], "tempah")
    butang.wait_for(timeout=15_000)
    k = kotak_el(pg, butang)
    if k["y"] + k["height"] > V3["fon_bawah_selamat"]:       # below the fold: bring the demo block into view first
        butang.evaluate("e => e.scrollIntoView({block: 'center'})")
        pg.wait_for_timeout(400)
        k = kotak_el(pg, butang)
    simpan_kotak("hantu_butang", {**k, "teks": teks})
    gambar(pg, "v3-masuk-hantu")
    slug, saat = tekan_demo(pg, "en", V3["hantu_kunci"], 60, "tempah")
    print("hantu demo", round(saat, 1), "s", flush=True)
    pg.wait_for_selector("tbody tr", timeout=60_000)
    pg.evaluate("window.scrollTo(0, 0)")
    gambar(pg, "v3-hantu-atas")
    # The grid under the sticky top bar: the table's heading row just below the bar.
    pg.evaluate("""(ofset) => { const bar = document.querySelector('header[data-bar-rangka]');
        const h = bar.getBoundingClientRect().height; const t = document.querySelector('table').getBoundingClientRect().top;
        window.scrollTo(0, window.scrollY + t - h - ofset); }""", V3["grid_ofset_atas"])
    print("haunted-house grid: Free cells", ada_bebas(pg), "· rooms",
          [x.strip() for x in pg.locator("thead th").all_inner_texts()], flush=True)
    gambar(pg, "v3-hantu-grid")
    ctx.close()


def main() -> None:
    KELUAR.mkdir(parents=True, exist_ok=True)
    sahaja = set(sys.argv[1].split(",")) if len(sys.argv) > 1 else {"tempah", "hadir", "hantu"}
    with sync_playwright() as p:
        b = p.webkit.launch()
        fon = {**p.devices["iPhone 13"], "device_scale_factor": KONFIG["dsf_telefon"]}
        for nama, fn in (("tempah", tempah), ("hadir", hadir), ("hantu", hantu)):
            if nama in sahaja:
                fn(b, fon)
        b.close()
    print("ok", sorted(x.name for x in KELUAR.glob("v3-*.png")))


if __name__ == "__main__":
    main()

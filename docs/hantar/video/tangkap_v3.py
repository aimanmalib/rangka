#!/usr/bin/env python3
"""Real screens for video v3 from the LIVE demo — WebKit iPhone 13, the public demo buttons; nothing is typed.

Why v3 recaptures: the v2 phone grid was taken after the school's last slot of the day, so every visible cell read
"Not bookable" (a past slot is not bookable, apps/tempah/src/domain/slot.ts). v3 opens the next day of the date strip whose
grid has Free cells (all its slots are still ahead), and adds the beat of Tempah's third demo button, "Try the haunted house".
The attendance beat (part `projektor`) is captured again too: v2 checked in with the demo admin's own cookie, and the admin is
not on the roster, so the projector kept "0/9 present" and only "+1 extra" appeared. v3 uses the seeded OPEN sesi of a new Hadir
copy and a phone with NO cookies that joins it as a rostered member ("Join this session", demo R11), so the count rises.

  ~/ops/autopilot/bin/ujian-pelayar.sh python3 docs/hantar/video/tangkap_v3.py [tempah,hadir,hantu,projektor]

Writes docs/hantar/video/work/aset/ (git-ignored):
  v3-tempah-fon, v3-tempah-fon-xray   Tempah signed in as the demo teacher, on that day; then X-ray on
  v3-hadir-fon-xray                   Hadir signed in as the demo admin, X-ray on (its label shows the build's skeleton share)
  v3-masuk-hantu                      Tempah's sign-in page (?demo=1) with its three demo buttons
  v3-hantu-atas, v3-hantu-grid        the private copy that "Try the haunted house" makes: the top of its day page, then its grid
  v3-hadir-proj-0, -putar, -1         the projector (desktop): code A, the code changes, the count one higher (slug covered)
  v3-hadir-sertai, -kod, -berjaya     the phone: "Join this session", the projector's code typed, the success state
  kotak.json                          boxes for the stage (CSS px of the capture): the haunted-house button, the X-ray table label,
                                      the projector count; `hadir_tutup` = the QR and address boxes covered (image px)
Presses: one demo button per part (four in all) and one "Join this session", inside the demo's own rate limits; the demo deletes
the copies after their lifetime, as it does for any visitor. Values (button keys, scroll offsets, the sesi) from tangkap.json `v3`.
"""

from __future__ import annotations

import json
import re
import sys
import time
from datetime import datetime, timedelta
from pathlib import Path
from urllib.parse import urlencode, urlparse
from zoneinfo import ZoneInfo

AKAR = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(AKAR / "e2e"))
from demo_asas import cari_butang, tekan_demo  # noqa: E402
from hadir_aliran import SEMASA_JS  # noqa: E402
from hadir_asas import hidrat_borang  # noqa: E402
from playwright.sync_api import Page, sync_playwright  # noqa: E402
from tutup_alamat import tutup  # noqa: E402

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


def kiraan(pg: Page) -> tuple[int, int]:
    """The projector count "<x>/<y> present" as (x, y)."""
    n = re.findall(r"\d+", pg.evaluate("() => document.querySelector('[data-kiraan]')?.textContent ?? ''"))
    return int(n[0]), int(n[1])


def kod_skrin(pg: Page, n: int) -> str:
    pg.wait_for_function(SEMASA_JS, arg=n, timeout=60_000)
    return pg.evaluate("() => document.querySelector('[data-kod]').textContent.trim()")


def ukur_tutup(ps: Page) -> dict:
    """Boxes to cover on the projector, in image px: the QR graphic (inside the only block of the aside, so its white frame
    stays as in v2) and the address lines after the first (each line box of the address text, from a Range), plus where the
    replacement text goes and its size."""
    dsf = KONFIG["dsf_desktop"]
    u = ps.evaluate("""() => {
      const c = document.querySelector('aside > div');
      const q = (c.firstElementChild || c).getBoundingClientRect();
      const e = document.querySelector('[data-alamat]'); const r = document.createRange(); r.selectNodeContents(e);
      const baris = [];
      for (const k of r.getClientRects()) { const b = baris.find(x => Math.abs(x[1] - k.top) < 2);
        if (b) { b[0] = Math.min(b[0], k.left); b[2] = Math.max(b[2], k.right); b[3] = Math.max(b[3], k.bottom); }
        else baris.push([k.left, k.top, k.right, k.bottom]); }
      baris.sort((a, b) => a[1] - b[1]);
      const kanan = e.closest('aside').getBoundingClientRect().right;
      return {qr: [q.left, q.top, q.right, q.bottom], baris, kanan, fon: parseFloat(getComputedStyle(e).fontSize)};
    }""")
    b = u["baris"]
    kedua = b[1] if len(b) > 1 else b[0]
    return {"qr": [v * dsf for v in u["qr"]],
            "alamat": [(kedua[0] - 4) * dsf, (kedua[1] - 2) * dsf, u["kanan"] * dsf, (b[-1][3] + 2) * dsf],
            "ganti_xy": [kedua[0] * dsf, (kedua[1] + 2) * dsf], "saiz_fon": round(u["fon"] * dsf), "baris": len(b)}


def projektor(b, fon: dict) -> None:
    """The attendance beat: the projector of the seeded open sesi of a NEW Hadir demo copy (desktop), and a phone with no
    cookies that opens its check-in address, joins as a rostered member and types the code; the count rises by one."""
    desk = {"viewport": KONFIG["desktop"], "device_scale_factor": KONFIG["dsf_desktop"]}
    mh = json.loads((AKAR / "apps/hadir/mesej/en.json").read_text())
    sertai_teks = json.loads((AKAR / "packages/teras/mesej/en.json").read_text())["demo"]["sertai"]["butang"]
    cs = b.new_context(**desk)
    ps = cs.new_page()
    ps.goto(f"{V2['hadir']}/en/masuk?demo=1", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(ps, "en", V3["hadir_kunci"], 60)
    print("hadir demo", round(saat, 1), "s", flush=True)
    ps.wait_for_load_state("networkidle")
    # The seeded open sesi: its row carries the "Open" badge (and the seeded title).
    baris = ps.locator("main ul > li")
    buka = mh["status"]["hadir"]["dibuka"]
    i = next(j for j in range(baris.count())
             if baris.nth(j).locator("[data-lajur=keadaan]").inner_text().strip() == buka
             and V3["hadir_sesi"] in baris.nth(j).inner_text())
    href = baris.nth(i).locator("a").first.get_attribute("href") or ""
    sid = href.rstrip("/").rsplit("/", 1)[-1]
    ps.goto(f"{V2['hadir']}{href.rstrip('/')}/paparan", wait_until="networkidle", timeout=120_000)
    ps.wait_for_selector("[data-kod]", timeout=60_000)
    n = len(ps.evaluate("() => document.querySelector('[data-kod]').textContent.trim()"))

    # The phone: no cookies, the address the projector shows (the QR carries the same path).
    cf = b.new_context(**fon, locale="en-US")
    pf = cf.new_page()
    alamat = ps.locator("[data-alamat]").first.inner_text().strip()
    pf.goto(f"{V2['hadir']}{urlparse(alamat).path}", wait_until="networkidle", timeout=120_000)
    sertai = pf.locator('form[action="/api/demo/sertai"]').get_by_role("button", name=sertai_teks, exact=True)
    sertai.wait_for(timeout=30_000)
    gambar(pf, "v3-hadir-sertai")
    sertai.click()
    pf.wait_for_url(re.compile(rf"/en/o/{re.escape(slug)}/hadir/{re.escape(sid)}$"), timeout=60_000)
    pf.wait_for_selector("main form input", timeout=60_000)
    hidrat_borang(pf)

    kod_a = kod_skrin(ps, n)
    awal = kiraan(ps)
    gambar(ps, "v3-hadir-proj-0")
    had = time.time() + 120
    while time.time() < had:
        kod_b = kod_skrin(ps, n)
        if kod_b != kod_a:
            break
        ps.wait_for_timeout(500)
    else:
        raise RuntimeError("the projector code did not change within 120 s")
    gambar(ps, "v3-hadir-proj-putar")
    pf.locator("main form input").fill(kod_b)
    gambar(pf, "v3-hadir-kod")
    pf.locator("main form button[type=submit]").click()
    pf.wait_for_selector('[data-hasil="berjaya"]', timeout=60_000)
    gambar(pf, "v3-hadir-berjaya")
    ps.wait_for_function("""(x) => { const n = (document.querySelector('[data-kiraan]')?.textContent ?? '').match(/\\d+/g);
        return !!n && Number(n[0]) === x; }""", arg=awal[0] + 1, timeout=60_000)
    akhir = kiraan(ps)
    gambar(ps, "v3-hadir-proj-1")
    print("projector count", awal, "->", akhir, "· extras", ps.locator("[data-tambahan]").count(), flush=True)
    simpan_kotak("hadir_kiraan", {**kotak_el(ps, ps.locator("[data-kiraan]").first), "awal": list(awal), "akhir": list(akhir)})
    t = ukur_tutup(ps)
    fail = ["v3-hadir-proj-0", "v3-hadir-proj-putar", "v3-hadir-proj-1"]
    simpan_kotak("hadir_tutup", {**t, "fail": fail})
    for nama in fail:
        tutup(KELUAR / f"{nama}.png", t["qr"], t["alamat"], t["ganti_xy"], t["saiz_fon"])
    cf.close()
    cs.close()


def main() -> None:
    KELUAR.mkdir(parents=True, exist_ok=True)
    sahaja = set(sys.argv[1].split(",")) if len(sys.argv) > 1 else {"tempah", "hadir", "hantu", "projektor"}
    with sync_playwright() as p:
        b = p.webkit.launch()
        fon = {**p.devices["iPhone 13"], "device_scale_factor": KONFIG["dsf_telefon"]}
        for nama, fn in (("tempah", tempah), ("hadir", hadir), ("hantu", hantu), ("projektor", projektor)):
            if nama in sahaja:
                fn(b, fon)
        b.close()
    print("ok", sorted(x.name for x in KELUAR.glob("v3-*.png")))


if __name__ == "__main__":
    main()

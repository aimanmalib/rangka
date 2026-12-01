#!/usr/bin/env python3
"""Sign-in and organisation layout of Hadir (task 18, R1 R7 R10 R14) — WebKit.

Faces: iPhone 13 (ms), 320x640 (en) and 1440x900 (ms). Checks, each printed as LULUS/GAGAL with its measurements:
  (a) signed out, /<lang>/o/<slug>/saya lands on /<lang>/masuk?ke=<that path>; after signing in as a member the
      browser is back on /<lang>/o/<slug>/saya and shows its heading;
  (b) member, phone: the bottom navigation is fixed, its bottom == innerHeight (+-1 px), it holds exactly the configured
      items (labels from apps/hadir/mesej), every link >= 44 px tall, and the page has no horizontal overflow;
      1440: the navigation is a left rail (not fixed, at the left edge) and the content column is <= 960 px;
  (c) a member of the OTHER seeded organisation opens the first one: the refusal heading is shown and the first
      organisation's name does not appear anywhere in the page text;
  (d) an unknown slug, /<lang>/o/tiada-org-ini. A signed-out visitor is sent to sign-in before the slug is looked up, so a
      stranger cannot learn which organisations exist; hence two checks:
      (d1) signed out: lands on /<lang>/masuk?ke=/<lang>/o/tiada-org-ini, the same redirect as for a real slug;
      (d2) signed in as the member: HTTP 404 and the h1 is the not-found title from the app's messages.
Nothing is written to the database: only sign-in sessions are created (better-auth session rows are the only side effect).

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_layout.py [--url http://localhost:3102] [--db state/x.db]
URL also from HADIR_URL; screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR. `--db` is accepted for symmetry with the
Tempah checks and ignored. Accounts and password come from packages/teras/benih.json (first organisation = the one
tested, second = the "other" one); labels from apps/hadir/mesej/<lang>.json and apps/hadir/konfig.json.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path
from urllib.parse import quote, unquote, urlparse, parse_qs

from playwright.sync_api import Page, sync_playwright

from hos_lokal import pastikan_lokal

AKAR = Path(__file__).resolve().parent.parent
TOL = 1.0
TINGGI_SENTUH = 44
LEBAR_MAKS = 960

NAV_JS = """(label) => {
  const nav = document.querySelector(`nav[aria-label="${label}"]`);
  if (!nav) return null;
  const r = nav.getBoundingClientRect();
  const pautan = [...nav.querySelectorAll('a')].map(a => ({
    t: (a.innerText || '').trim().replace(/\\s+/g, ' '), h: Math.round(a.getBoundingClientRect().height),
    semasa: a.getAttribute('aria-current') === 'page' }));
  const main = document.querySelector('main');
  return { kedudukan: getComputedStyle(nav).position, atas: r.top, bawah: r.bottom, kiri: r.left, lebar: r.width,
           vh: innerHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
           lebarMain: main ? main.getBoundingClientRect().width : null, pautan };
}"""


def baca_json(p: Path) -> dict:
    return json.loads(p.read_text(encoding="utf-8"))


def data_demo() -> dict:
    benih = baca_json(AKAR / "packages/teras/benih.json")
    org, lain = benih["organisasi"][0], benih["organisasi"][1]
    return {
        "slug": org["slug"],
        "nama": [org["nama"], org["tetapan"]["nama"], *org["tetapan"]["tajuk"].values()],
        "ahli": next(a["emel"] for a in org["ahli"] if a["peranan"] == "pengguna"),
        "luar": next(a["emel"] for a in lain["ahli"] if a["peranan"] == "pentadbir"),
        "kata": benih["kataLaluanDemo"],
    }


class Semakan:
    def __init__(self) -> None:
        self.gagal: list[str] = []
        self.n = 0

    def rekod(self, nama: str, lulus: bool, ukuran: dict) -> None:
        self.n += 1
        print(f"{'LULUS' if lulus else 'GAGAL'} {nama} {json.dumps(ukuran, ensure_ascii=False)}", flush=True)
        if not lulus:
            self.gagal.append(nama)


def bulat(g: dict | None) -> dict:
    return {} if g is None else {k: round(v, 1) if isinstance(v, float) else v for k, v in g.items()}


def tunggu_hidrat(pg: Page) -> None:
    pg.wait_for_load_state("networkidle")
    pg.wait_for_function("() => Object.keys(document.querySelector('nav a') ?? {}).some(k => k.startsWith('__react'))",
                         timeout=60_000)


def log_masuk(pg: Page, emel: str, kata: str) -> None:
    """Fill the sign-in form on the current /masuk page (retry: hydration may not have finished). Local dev servers only."""
    pastikan_lokal(pg.url)
    for cuba in range(4):
        pg.wait_for_function("() => !!document.querySelector('input[type=email]') && "
                             "Object.keys(document.querySelector('form:has(input[type=password])')).some(k => k.startsWith('__react'))",
                             timeout=60_000)
        pg.fill("input[type=email]", emel)
        pg.fill("input[type=password]", kata)
        pg.click("form:has(input[type=password]) button[type=submit]")  # the demo block sits above the form (J1)
        try:
            pg.wait_for_url(lambda u: "/masuk" not in u, timeout=30_000)
            return
        except Exception:
            print(f"masuk cuba {cuba} gagal", flush=True)
            # On a cold dev compile the sign-in can land after the 30 s wait: the reload is then interrupted by that late
            # navigation. Signed in after all = done; otherwise reload and try again.
            try:
                pg.goto(pg.url, wait_until="networkidle", timeout=120_000)
            except Exception as e:
                print(f"masuk cuba {cuba}: muat semula terganggu ({type(e).__name__})", flush=True)
            if "/masuk" not in pg.url:
                pg.wait_for_load_state("networkidle")
                return
    raise RuntimeError(f"tidak dapat masuk sebagai {emel}")


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-layout-{nama}.png"))


def semak_a(s: Semakan, b, opts: dict, label: str, url: str, lang: str, demo: dict, m: dict, d: Path | None) -> None:
    slug = demo["slug"]
    sasaran = f"/{lang}/o/{slug}/saya"
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    pg.goto(f"{url}{sasaran}", wait_until="networkidle", timeout=120_000)
    u = urlparse(pg.url)
    ke = parse_qs(u.query).get("ke", [None])[0]
    s.rekod(f"(a) {label} belum masuk -> masuk?ke=", u.path == f"/{lang}/masuk" and ke == sasaran,
            {"url": pg.url, "ke": ke, "dijangka": sasaran})
    gambar(pg, d, f"{label}-masuk")
    log_masuk(pg, demo["ahli"], demo["kata"])
    pg.wait_for_load_state("networkidle")
    tajuk = pg.locator("h1").first.inner_text()
    s.rekod(f"(a) {label} selepas masuk kembali ke /saya", urlparse(pg.url).path == sasaran and tajuk == m["hadir"]["nav"]["saya"],
            {"url": pg.url, "h1": tajuk})
    ctx.close()


def semak_b(s: Semakan, b, opts: dict, label: str, url: str, lang: str, demo: dict, m: dict, item: list[str],
            lebar: bool, d: Path | None) -> None:
    slug = demo["slug"]
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    pg.goto(f"{url}/{lang}/masuk?ke={quote(f'/{lang}/o/{slug}', safe='')}", wait_until="networkidle", timeout=120_000)
    log_masuk(pg, demo["ahli"], demo["kata"])
    tunggu_hidrat(pg)
    g = bulat(pg.evaluate(NAV_JS, m["hadir"]["nav"]["label"]))
    teks = [p["t"] for p in g.get("pautan", [])]
    ada = bool(g)
    sama = teks == [m["hadir"]["nav"][k] for k in item]
    if not lebar:
        lulus = (ada and g["kedudukan"] == "fixed" and abs(g["bawah"] - g["vh"]) <= TOL and sama
                 and all(p["h"] >= TINGGI_SENTUH for p in g["pautan"]) and g["sw"] <= g["cw"])
        s.rekod(f"(b) {label} nav bawah, {len(item)} item, >= {TINGGI_SENTUH} px", lulus, g)
    else:
        lulus = (ada and g["kedudukan"] != "fixed" and g["kiri"] <= TOL and sama
                 and g["lebarMain"] is not None and g["lebarMain"] <= LEBAR_MAKS + TOL and g["sw"] <= g["cw"])
        s.rekod(f"(b) {label} lajur kiri, kandungan <= {LEBAR_MAKS} px", lulus, g)
    gambar(pg, d, f"{label}-sesi")
    ctx.close()


def semak_c(s: Semakan, b, opts: dict, label: str, url: str, lang: str, demo: dict, m: dict, d: Path | None) -> None:
    slug = demo["slug"]
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    pg.goto(f"{url}/{lang}/masuk?ke={quote(f'/{lang}/o/{slug}', safe='')}", wait_until="networkidle", timeout=120_000)
    log_masuk(pg, demo["luar"], demo["kata"])
    pg.wait_for_load_state("networkidle")
    tajuk = pg.locator("h1").first.inner_text()
    badan = pg.inner_text("body")
    html = pg.content()
    bocor = [n for n in demo["nama"] if n in badan or n in html]
    s.rekod(f"(c) {label} bukan ahli -> panel tolak, tanpa nama organisasi",
            urlparse(pg.url).path == f"/{lang}/o/{slug}" and tajuk == m["hadir"]["akses"]["tajuk"] and not bocor,
            {"h1": tajuk, "bocor": bocor})
    gambar(pg, d, f"{label}-bukan-ahli")
    ctx.close()


def semak_d(s: Semakan, b, opts: dict, label: str, url: str, lang: str, demo: dict, m: dict, d: Path | None) -> None:
    sasaran = f"/{lang}/o/tiada-org-ini"
    # (d1) signed out: same redirect as for a real slug, so nothing reveals whether an organisation exists.
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    pg.goto(f"{url}{sasaran}", wait_until="networkidle", timeout=120_000)
    u = urlparse(pg.url)
    ke = parse_qs(u.query).get("ke", [None])[0]
    s.rekod(f"(d1) {label} belum masuk, slug tidak dikenali -> masuk?ke=",
            u.path == f"/{lang}/masuk" and ke == sasaran, {"url": pg.url, "ke": ke, "dijangka": sasaran})
    ctx.close()
    # (d2) signed in as a member: the unknown slug answers 404 with the translated not-found title.
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    pg.goto(f"{url}/{lang}/masuk", wait_until="networkidle", timeout=120_000)
    log_masuk(pg, demo["ahli"], demo["kata"])
    pg.wait_for_load_state("networkidle")
    resp = pg.goto(f"{url}{sasaran}", wait_until="networkidle", timeout=120_000)
    status = resp.status if resp else None
    tajuk = pg.locator("h1").first.inner_text()
    s.rekod(f"(d2) {label} ahli, slug tidak dikenali -> 404", status == 404 and tajuk == m["tiada"]["tajuk"],
            {"status": status, "h1": tajuk, "dijangka": m["tiada"]["tajuk"]})
    gambar(pg, d, f"{label}-404")
    ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default=os.environ.get("HADIR_URL", "http://localhost:3102"))
    ap.add_argument("--db", default=None, help="accepted and ignored: this check writes nothing to the database")
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    a = ap.parse_args()
    demo = data_demo()
    # The signed-in member is a pengguna: an item that names a permission (`perlu`, e.g. "tetapan") is not in their navigation.
    item = [i["kunci"] for i in baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["navigasi"] if "perlu" not in i]
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    s = Semakan()
    mula = time.time()
    with sync_playwright() as p:
        b = p.webkit.launch()
        muka = [
            ("iphone13-ms", "ms", dict(**p.devices["iPhone 13"]), False),
            ("320-en", "en", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True,
                                  has_touch=True), False),
            ("1440-ms", "ms", dict(viewport={"width": 1440, "height": 900}), True),
        ]
        for label, lang, opts, lebar in muka:
            m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
            if not lebar:
                semak_a(s, b, opts, label, a.url, lang, demo, m, d)
            semak_b(s, b, opts, label, a.url, lang, demo, m, item, lebar, d)
            semak_c(s, b, opts, label, a.url, lang, demo, m, d)
            semak_d(s, b, opts, label, a.url, lang, demo, m, d)
        b.close()
    print(f"masa {round(time.time() - mula)} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    return 1 if s.gagal else 0


if __name__ == "__main__":
    sys.exit(main())

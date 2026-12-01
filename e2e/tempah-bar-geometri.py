#!/usr/bin/env python3
"""Geometry check for the Tempah booking bar against the day grid (WebKit).

Fails (exit 1, prints the measurements) when any invariant breaks, on iPhone 13 and 320x640, in ms and en:
  (a) no bar (no selection): page scrollWidth == clientWidth;
  (b) select a cell in the FIRST and in the LAST row: bar.bottom == top of the fixed bottom navigation (innerHeight
      when there is none; +-1 px), the tapped cell and the
      cell below it (when there is one) end at or above panel.top and start at or below the sticky header;
  (c) CLASH: a second browser context (pentadbir, 1440) books the same slot, the first context confirms; after the
      server action and refresh, wait on events (the clash cell holds the new booking, then its rect is equal over
      consecutive animation frames, limit 5 s) -> the WHOLE clash cell is between the header and panel.top, the
      message is inside the panel, the confirm button is disabled;
  (d) 1440x900: the bar does not cover the selected cell.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/tempah-bar-geometri.py [--url http://localhost:3106] \
      [--db state/p6-demo.db] [--tarikh YYYY-MM-DD] [--gambar DIR] [--aliran geometri|kelulusan|tetapan|staf|laporan|qr|semua]
URL also from TEMPAH_URL, DB from RANGKA_DB_URL (file:...). Demo accounts and password come from the seed
(packages/teras/benih.json) and the org slug from apps/tempah/konfig.json; nothing about the data is hard-coded.
Bookings the check creates are titled "e2e-<run>" and are deleted from the DB at the end (with their audit rows).
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import signal
import sqlite3
import sys
import time
import uuid
from pathlib import Path
from urllib.parse import quote

from playwright.sync_api import Page, sync_playwright

import tempah_kelulusan  # noqa: E402  (same folder; the script's folder is on sys.path)
import tempah_laporan  # noqa: E402
import tempah_qr  # noqa: E402
import tempah_staf  # noqa: E402
import tempah_tetapan  # noqa: E402
from hos_lokal import pastikan_lokal  # noqa: E402

AKAR = Path(__file__).resolve().parent.parent
TOL = 1.0  # px tolerance for sub-pixel layout
# Equal rect over this many consecutive frames = settled. Measured: a smooth scroll can start a few frames after the
# tap under host load, so 3 frames sometimes read the pre-scroll position.
STABIL_BINGKAI = 10

GEOMETRI_JS = """(kunci) => {
  const panel = document.querySelector('[aria-live=polite]')?.parentElement ?? null;
  const hdr = document.querySelector('header');
  const gaya = hdr ? getComputedStyle(hdr).position : '';
  const atas = hdr && (gaya === 'sticky' || gaya === 'fixed') ? Math.max(0, hdr.getBoundingClientRect().bottom) : 0;
  const kotak = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { atas: r.top, bawah: r.bottom }; };
  const sel = (k) => k ? document.querySelector(`[data-sel="${k}"]`) : null;
  const form = panel?.querySelector('form') ?? null;
  const mesej = panel?.querySelector('[aria-live=polite] p') ?? null;
  // The shell's bottom navigation (phone): the bar sits on top of it. None, or a rail (not fixed) = viewport bottom.
  const nav = [...document.querySelectorAll('nav')].find(n => getComputedStyle(n).position === 'fixed') ?? null;
  return {
    navAtas: nav ? nav.getBoundingClientRect().top : innerHeight,
    vh: innerHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    hdrBawah: atas, panel: kotak(form || mesej ? panel : null), sel: kotak(sel(kunci?.[0])), seterusnya: kotak(sel(kunci?.[1])),
    mesejDalamPanel: !!(mesej && panel && panel.contains(mesej)), teksMesej: mesej?.innerText ?? null,
    sahkanLumpuh: form ? !!form.querySelector('button[type=submit]')?.disabled : null,
  };
}"""

# Resolves when the rect of the element is equal over `n` consecutive animation frames (or `null` after `had` ms).
STABIL_JS = """async ([kunci, n, had]) => {
  const mula = performance.now(); let lepas = null; let sama = 0;
  while (performance.now() - mula < had) {
    await new Promise((r) => requestAnimationFrame(() => r()));
    const e = document.querySelector(`[data-sel="${kunci}"]`);
    const r = e ? e.getBoundingClientRect() : null;
    const k = r ? `${r.top}|${r.bottom}|${scrollY}` : 'tiada';
    sama = k === lepas && r ? sama + 1 : 0; lepas = k;
    if (sama >= n) return performance.now() - mula;
  }
  return null;
}"""


def baca_json(p: Path) -> dict:
    return json.loads(p.read_text(encoding="utf-8"))


def akaun_demo() -> tuple[str, dict[str, str], str]:
    benih = baca_json(AKAR / "packages/teras/benih.json")
    slug = baca_json(AKAR / "apps/tempah/konfig.json")["tetapan"]["demo"]["slug"]
    org = next(o for o in benih["organisasi"] if o["slug"] == slug)
    emel = {a["peranan"]: a["emel"] for a in org["ahli"]}
    return slug, emel, benih["kataLaluanDemo"]


def label_konflik(lang: str) -> str:
    return baca_json(AKAR / f"apps/tempah/mesej/{lang}.json")["tempah"]["pilih"]["konflik"]


class Semakan:
    def __init__(self) -> None:
        self.gagal: list[str] = []
        self.baris: list[str] = []

    def rekod(self, nama: str, lulus: bool, ukuran: dict) -> None:
        tanda = "LULUS" if lulus else "GAGAL"
        self.baris.append(f"{tanda} {nama} {json.dumps(ukuran, ensure_ascii=False)}")
        print(self.baris[-1], flush=True)
        if not lulus:
            self.gagal.append(nama)


def antara(kotak: dict | None, atas: float, bawah: float) -> bool:
    return kotak is not None and kotak["atas"] >= atas - TOL and kotak["bawah"] <= bawah + TOL


def bulat(g: dict) -> dict:
    def b(v):
        return {k: round(x, 1) for k, x in v.items()} if isinstance(v, dict) else v
    return {k: b(v) for k, v in g.items()}


def masuk(b, opts: dict, url: str, lang: str, slug: str, tarikh: str, emel: str, kata: str) -> tuple:
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    pastikan_lokal(url)  # the seed password is for local dev servers only (J9a)
    ke = quote(f"/{lang}/o/{slug}?tarikh={tarikh}", safe="")
    for cuba in range(4):
        pg.goto(f"{url}/{lang}/masuk?ke={ke}", wait_until="networkidle", timeout=120_000)
        # The form posts through client code: wait for hydration before typing (React attaches on hydrate).
        pg.wait_for_function("() => !!document.querySelector('input[type=email]') && "
                             "Object.keys(document.querySelector('form:has(input[type=password])')).some(k => k.startsWith('__react'))",
                             timeout=60_000)
        pg.fill("input[type=email]", emel)
        pg.fill("input[type=password]", kata)
        pg.click("form:has(input[type=password]) button[type=submit]")  # the demo block sits above the form (J1)
        try:
            pg.wait_for_url(lambda u: "/masuk" not in u, timeout=30_000)
            break
        except Exception:
            print(f"masuk cuba {cuba} gagal", flush=True)
    else:
        raise RuntimeError(f"tidak dapat masuk sebagai {emel}")
    pg.wait_for_load_state("networkidle")
    pg.wait_for_selector("tbody tr", timeout=60_000)
    pg.wait_for_function("() => Object.keys(document.querySelector('tbody button[aria-pressed]') ?? {})"
                         ".some(k => k.startsWith('__react'))", timeout=60_000)
    return ctx, pg


def sel_bebas(pg: Page, baris: int, langkau: set[str] | None = None) -> str:
    """data-sel key of the first free (tappable) cell in row `baris` (negative = from the end)."""
    kunci = pg.evaluate(
        """([i, langkau]) => { const rs = document.querySelectorAll('tbody tr'); const tr = rs[i < 0 ? rs.length + i : i];
           for (const b of tr?.querySelectorAll('td button[aria-pressed=false][data-sel]') ?? [])
             if (!langkau.includes(b.dataset.sel)) return b.dataset.sel; return null; }""",
        [baris, sorted(langkau or [])],
    )
    if kunci is None:
        raise RuntimeError(f"tiada sel bebas di baris {baris}")
    return kunci


def seterusnya(kunci: str) -> str:
    sumber, i = kunci.rsplit(":", 1)
    return f"{sumber}:{int(i) + 1}"


def ketuk(pg: Page, kunci: str) -> None:
    pg.locator(f'[data-sel="{kunci}"]').scroll_into_view_if_needed()
    pg.locator(f'[data-sel="{kunci}"]').click()
    pg.wait_for_selector("form[aria-label]")
    if pg.evaluate(STABIL_JS, [kunci, STABIL_BINGKAI, 5000]) is None:
        print(f"amaran: sel {kunci} tidak stabil dalam 5 s", flush=True)


def kosongkan(pg: Page) -> None:
    pg.locator("form[aria-label] button[type=button]").first.click()
    pg.wait_for_selector("form[aria-label]", state="detached")


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"P7-{nama}.png"))


def semak_pilih(s: Semakan, pg: Page, label: str, baris: int, d: Path | None) -> None:
    pg.evaluate("window.scrollTo(0, 0)" if baris >= 0 else "window.scrollTo(0, document.body.scrollHeight)")
    k = sel_bebas(pg, baris)
    ketuk(pg, k)
    g = bulat(pg.evaluate(GEOMETRI_JS, [k, seterusnya(k)]))
    p = g["panel"]
    lulus = (
        p is not None
        and abs(p["bawah"] - g["navAtas"]) <= TOL
        and antara(g["sel"], g["hdrBawah"], p["atas"])
        and (g["seterusnya"] is None or antara(g["seterusnya"], g["hdrBawah"], p["atas"]))
        and g["sw"] <= g["cw"]
    )
    s.rekod(f"(b) {label} pilih baris {'akhir' if baris < 0 else baris + 1} {k}", lulus, g)
    gambar(pg, d, f"{label}-pilih-{'akhir' if baris < 0 else 'pertama'}")
    kosongkan(pg)


def semak_bertindih(s: Semakan, pg: Page, pg_lain: Page, label: str, lang: str, tajuk: str,
                    baris: int, d: Path | None) -> None:
    pg.evaluate("window.scrollTo(0, 0)")
    k = sel_bebas(pg, baris)
    ketuk(pg, k)
    # The other context books the same slot first.
    pg_lain.reload(wait_until="networkidle")
    pg_lain.wait_for_function(f"""() => Object.keys(document.querySelector('[data-sel="{k}"]') ?? {{}})
                                  .some(x => x.startsWith('__react'))""", timeout=60_000)
    pg_lain.locator(f'[data-sel="{k}"]').click()
    pg_lain.fill("form[aria-label] input", f"{tajuk}-lain")
    pg_lain.locator("form[aria-label] button[type=submit]").click()
    pg_lain.wait_for_selector("form[aria-label]", state="detached", timeout=30_000)
    # The first context confirms the now-taken slot.
    pg.fill("form[aria-label] input", tajuk)
    pg.locator("form[aria-label] button[type=submit]").click()
    # Events, not sleeps: the clash label is on the cell, the refreshed grid shows the other booking in it,
    # then the cell rect is equal over consecutive frames (scrolling finished).
    pg.wait_for_function(
        """([k, lbl, t]) => { const e = document.querySelector(`[data-sel="${k}"]`);
             return !!e && e.innerText.includes(lbl) && e.innerText.includes(t); }""",
        arg=[k, label_konflik(lang), f"{tajuk}-lain"], timeout=30_000,
    )
    stabil = pg.evaluate(STABIL_JS, [k, STABIL_BINGKAI, 5000])
    g = bulat(pg.evaluate(GEOMETRI_JS, [k, None]))
    g["stabilMs"] = None if stabil is None else round(stabil)
    p = g["panel"]
    lulus = (
        stabil is not None
        and p is not None
        and g["sel"] is not None
        and g["sel"]["atas"] >= -TOL
        and antara(g["sel"], g["hdrBawah"], p["atas"])
        and g["mesejDalamPanel"]
        and g["sahkanLumpuh"] is True
        and g["sw"] <= g["cw"]
    )
    s.rekod(f"(c) {label} bertindih {k}", lulus, g)
    gambar(pg, d, f"{label}-bertindih")
    kosongkan(pg)


def bersihkan(db: Path | None, awalan: str) -> int:
    if db is None or not db.exists():
        print(f"amaran: DB tiada ({db}); padam sendiri tempahan bertajuk {awalan}*", flush=True)
        return 0
    with sqlite3.connect(db, timeout=30) as c:
        ids = [r[0] for r in c.execute("SELECT id FROM tempahan WHERE tajuk LIKE ?", (f"{awalan}%",))]
        for i in ids:
            c.execute("DELETE FROM audit WHERE sasaran LIKE ? OR butiran LIKE ?", (f"%{i}%", f"%{i}%"))
        c.execute("DELETE FROM tempahan WHERE tajuk LIKE ?", (f"{awalan}%",))
    return len(ids)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default=os.environ.get("TEMPAH_URL", "http://localhost:3106"))
    db_env = os.environ.get("RANGKA_DB_URL", "")
    ap.add_argument("--db", default=db_env[5:] if db_env.startswith("file:") else None)
    besok = (dt.datetime.now(dt.timezone(dt.timedelta(hours=8))) + dt.timedelta(days=1)).date().isoformat()
    ap.add_argument("--tarikh", default=besok, help="day to test (within the booking window)")
    ap.add_argument("--baris-bertindih", default="1,10",
                    help="grid rows (0-based, comma list) for the clash case; row 1 near the top is the reviewed failure")
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    ap.add_argument("--aliran", choices=("geometri", "kelulusan", "tetapan", "staf", "laporan", "qr", "semua"), default="geometri",
                    help="geometri = invariants a-d (default); kelulusan = approval flow of task 18 (e2e/tempah_kelulusan.py); "
                         "tetapan = settings screen of task 19 (e2e/tempah_tetapan.py); "
                         "staf = task 20 staf flow + navigation (e2e/tempah_staf.py); "
                         "laporan = task 21 usage report against an oracle from the stored settings (e2e/tempah_laporan.py); "
                         "qr = task 23 printable QR, decoded in the page (e2e/tempah_qr.py)")
    ap.add_argument("--asas", default=os.environ.get("BETTER_AUTH_URL"),
                    help="origin the server puts in QR codes (BETTER_AUTH_URL of the dev server; default = --url)")
    a = ap.parse_args()
    # A killed run (timeout, queue limit) still reaches the `finally` below and deletes its e2e rows.
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))

    baris_bertindih = [int(x) for x in a.baris_bertindih.split(",")]
    slug, emel, kata = akaun_demo()
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    db = Path(a.db) if a.db else None
    awalan = f"e2e-{uuid.uuid4().hex[:8]}"
    s = Semakan()
    mula = time.time()
    try:
        with sync_playwright() as p:
            b = p.webkit.launch()
            muka = {
                "iphone13": dict(**p.devices["iPhone 13"]),
                "320": dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True),
            }
            if a.aliran in ("kelulusan", "semua"):
                tempah_kelulusan.jalan_selamat(s, b, {
                    "masuk": masuk, "ketuk": ketuk, "sel_bebas": sel_bebas, "peranti": p.devices,
                    "mesej": lambda lang: baca_json(AKAR / f"apps/tempah/mesej/{lang}.json"),
                    "url": a.url, "slug": slug, "tarikh": a.tarikh, "emel": emel, "kata": kata, "awalan": awalan,
                    "gambar": lambda pg, nama: gambar(pg, d, f"kelulusan-{nama}"),
                })
            if a.aliran in ("tetapan", "semua"):
                tempah_tetapan.jalan_selamat(s, b, {
                    "masuk": masuk, "peranti": p.devices, "db": db, "konfig": baca_json(AKAR / "apps/tempah/konfig.json"),
                    "mesej": lambda lang: baca_json(AKAR / f"apps/tempah/mesej/{lang}.json"),
                    "url": a.url, "slug": slug, "tarikh": a.tarikh, "emel": emel, "kata": kata, "awalan": awalan,
                    "gambar": lambda pg, nama: gambar(pg, d, f"tetapan-{nama}"),
                })
            if a.aliran in ("staf", "semua"):
                tempah_staf.jalan_selamat(s, b, {
                    "masuk": masuk, "ketuk": ketuk, "sel_bebas": sel_bebas, "label_konflik": label_konflik,
                    "peranti": p.devices, "mesej": lambda lang: baca_json(AKAR / f"apps/tempah/mesej/{lang}.json"),
                    "url": a.url, "slug": slug, "tarikh": a.tarikh, "emel": emel, "kata": kata, "awalan": awalan,
                    "gambar": lambda pg, nama: gambar(pg, d, f"staf-{nama}"),
                })
            if a.aliran in ("laporan", "semua"):
                tempah_laporan.jalan_selamat(s, b, {
                    "masuk": masuk, "peranti": p.devices, "db": db, "konfig": baca_json(AKAR / "apps/tempah/konfig.json"),
                    "mesej": lambda lang: baca_json(AKAR / f"apps/tempah/mesej/{lang}.json"),
                    "url": a.url, "slug": slug, "tarikh": a.tarikh, "emel": emel, "kata": kata, "awalan": awalan,
                    "gambar": lambda pg, nama: gambar(pg, d, f"laporan-{nama}"),
                })
            if a.aliran in ("qr", "semua"):
                tempah_qr.jalan_selamat(s, b, {
                    "masuk": masuk, "peranti": p.devices, "db": db, "asas": a.asas or a.url,
                    "mesej": lambda lang: baca_json(AKAR / f"apps/tempah/mesej/{lang}.json"),
                    "url": a.url, "slug": slug, "tarikh": a.tarikh, "emel": emel, "kata": kata, "awalan": awalan,
                    "gambar": lambda pg, nama: gambar(pg, d, f"qr-{nama}"),
                })
            for lang in (("ms", "en") if a.aliran in ("geometri", "semua") else ()):
                ctx_lain, pg_lain = masuk(b, dict(viewport={"width": 1440, "height": 900}), a.url, lang, slug,
                                          a.tarikh, emel["pentadbir"], kata)
                for nama, opts in muka.items():
                    label = f"{nama}-{lang}"
                    ctx, pg = masuk(b, opts, a.url, lang, slug, a.tarikh, emel["staf"], kata)
                    g = pg.evaluate(GEOMETRI_JS, None)
                    s.rekod(f"(a) {label} tiada bar", g["panel"] is None and g["sw"] == g["cw"], bulat(g))
                    semak_pilih(s, pg, label, 0, d)
                    semak_pilih(s, pg, label, -1, d)
                    for r in baris_bertindih:
                        semak_bertindih(s, pg, pg_lain, f"{label}-r{r}", lang, f"{awalan}-{label}-{r}", r, d)
                    ctx.close()
                # (d) wide screen: the bar must not cover the selected cell.
                pg_lain.evaluate("window.scrollTo(0, 0)")
                k = sel_bebas(pg_lain, baris_bertindih[-1])
                ketuk(pg_lain, k)
                g = bulat(pg_lain.evaluate(GEOMETRI_JS, [k, None]))
                p_ = g["panel"]
                s.rekod(f"(d) 1440-{lang} pilih {k}",
                        p_ is not None and antara(g["sel"], g["hdrBawah"], p_["atas"]) and g["sw"] <= g["cw"], g)
                gambar(pg_lain, d, f"1440-{lang}-pilih")
                ctx_lain.close()
            b.close()
    finally:
        n = bersihkan(db, awalan)
        n_s = tempah_tetapan.bersihkan_sumber(db, awalan)
        print(f"bersih: {n_s} sumber {awalan}* dipadam", flush=True)
        print(f"bersih: {n} tempahan {awalan}* dipadam", flush=True)
    print(f"masa {round(time.time() - mula)} s · {len(s.baris)} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    return 1 if s.gagal else 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Sesi list and open-a-sesi screen of Hadir (task 19, R2 R5 R14) — WebKit.

Faces: iPhone 13 (ms), 320x640 (en), 1440x900 (ms) and 1440x900 (en). Per face, each check is printed as LULUS/GAGAL with measurements:
  (a) staf: the list has at least one sesi row showing a state text and an "x of y" count, the "open a sesi" link exists,
      and scrollWidth <= clientWidth;
  (b) staf opens sesi/baharu and submits an empty title: the translated title error is shown, named by the input's
      aria-describedby, the title input has focus and lies fully between the top bar's bottom edge and the bottom
      navigation's top edge (the viewport bottom where the navigation is a side rail), the length typed before stays,
      and no sesi row is created; then an out-of-range length (above the config bound) with the title still empty shows
      BOTH translated errors (title and length), focus stays on the title, and still no sesi is created;
  (c) staf fills a title starting `e2e-`, keeps the defaults, submits: lands on the list and the sesi is listed as open;
  (d) pengguna: no "open a sesi" link, no count text, every row open, and the sesi of (c) is listed;
  (e) at 320 px, the form and the list have no horizontal overflow and every input, select, button and link is >= 44 px
      tall (a checkbox or radio is measured by its row);
  (f) at 1440 px (ms and en), in every visible row the type, start, state and count cells start at the same x (+-1 px),
      every start time is one line high (height <= 1.5 x its line-height), every [data-lajur="kiraan-xy"] and every
      [data-lajur="kiraan-tambahan"] is one line too, and at least one row with the extras span was measured (found by
      the span, not by title); the measurements are printed.
Every sesi this script creates (title prefix `e2e-`) is deleted at the end and on SIGTERM, with its jangkaan, kod,
kehadiran, cubaan and audit rows, so the demo database is left as it was. Sesi left by an earlier aborted run are removed first.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_sesi.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB; screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR. Accounts and password come
from packages/teras/benih.json (first organisation); texts from apps/hadir/mesej/<lang>.json; limits from apps/hadir/konfig.json.
"""

from __future__ import annotations

import argparse
import os
import re
import signal
import sqlite3
import sys
import time
from pathlib import Path
from urllib.parse import quote, urlparse

from playwright.sync_api import Page, sync_playwright

from hadir_layout import AKAR, Semakan, baca_json, bulat, log_masuk

AWALAN = "e2e-"
TINGGI_SENTUH = 44
TOL_LAJUR = 1.0

UKUR_JS = """() => {
  const r = e => e.getBoundingClientRect();
  const main = document.querySelector('main');
  const kecil = [];
  for (const e of main.querySelectorAll('input, select, button, textarea, a')) {
    if (e.type === 'hidden') continue;
    const sasaran = (e.type === 'radio' || e.type === 'checkbox') ? e.parentElement : e;
    const b = r(sasaran);
    if (b.width === 0 && b.height === 0) continue;
    if (b.height < %d - 0.5) kecil.push({ t: (e.innerText || e.id || e.name || e.type || '').slice(0, 30), h: Math.round(b.height) });
  }
  return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, kecil };
}""" % TINGGI_SENTUH

# The focused control against the two bars: the sticky top bar's bottom edge, and on a phone the fixed bottom navigation's
# top edge (the viewport bottom where the navigation is a side rail). Both measured, nothing hard-coded.
FOKUS_JS = """() => {
  const e = document.activeElement, r = e.getBoundingClientRect();
  const bar = document.querySelector('[data-bar-rangka]').getBoundingClientRect();
  const nav = document.querySelector('[data-nav-rangka]');
  const tetap = nav && getComputedStyle(nav).position === 'fixed';
  return { id: e.id, atas: r.top, bawah: r.bottom, barBawah: bar.bottom,
           ruangBawah: tetap ? nav.getBoundingClientRect().top : innerHeight, tetap: !!tetap };
}"""

# The columns of the list at 1024 px and up: the left edge of each named cell in every row, and whether the start time is one line.
LAJUR_JS = """() => {
  const lajur = ['jenis', 'mula', 'keadaan', 'kiraan'];
  const baris = [...document.querySelectorAll('main ul[aria-label] > li')].filter(li => li.getBoundingClientRect().height > 0);
  const kiri = Object.fromEntries(lajur.map(l => [l, baris.map(li => li.querySelector(`[data-lajur="${l}"]`))
    .filter(Boolean).map(e => e.getBoundingClientRect().left)]));
  const satuBaris = e => {
    const g = getComputedStyle(e), fs = parseFloat(g.fontSize);
    const lh = g.lineHeight === 'normal' ? 1.2 * fs : parseFloat(g.lineHeight);
    return { teks: e.innerText.replace(/\\s+/g, ' ').trim(), tinggi: e.getBoundingClientRect().height, barisTinggi: lh };
  };
  const sel = l => baris.map(li => li.querySelector(`[data-lajur="${l}"]`)).filter(Boolean).map(satuBaris);
  return { baris: baris.length, kiri, mula: sel('mula'), kiraanXy: sel('kiraan-xy'), kiraanTambahan: sel('kiraan-tambahan'),
           sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
}"""


def sambung(db: Path) -> sqlite3.Connection:
    return sqlite3.connect(db, timeout=30)


def bil_sesi(db: Path, slug: str) -> int:
    with sambung(db) as c:
        return c.execute("SELECT count(*) FROM sesi_hadir WHERE organisasi_id = (SELECT id FROM organisasi WHERE slug = ?)",
                         (slug,)).fetchone()[0]


def bersihkan(db: Path | None) -> int:
    """Delete every sesi whose title starts with the e2e prefix, children first. The demo data is not touched."""
    if db is None or not db.exists():
        return 0
    with sambung(db) as c:
        ids = [r[0] for r in c.execute("SELECT id FROM sesi_hadir WHERE tajuk LIKE ?", (f"{AWALAN}%",))]
        for i in ids:
            for jadual in ("cubaan_kod", "kod_tetingkap", "jangkaan", "kehadiran"):
                c.execute(f"DELETE FROM {jadual} WHERE sesi_id = ?", (i,))
            c.execute("DELETE FROM audit WHERE sasaran = ?", (f"sesi:{i}",))
            c.execute("DELETE FROM sesi_hadir WHERE id = ?", (i,))
    return len(ids)


def emel(benih: dict, peranan: str) -> str:
    return next(a["emel"] for a in benih["organisasi"][0]["ahli"] if a["peranan"] == peranan)


def masuk(b, opts: dict, url: str, lang: str, slug: str, akaun: str, kata: str):
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    pg.goto(f"{url}/{lang}/masuk?ke={quote(f'/{lang}/o/{slug}', safe='')}", wait_until="networkidle", timeout=120_000)
    log_masuk(pg, akaun, kata)
    pg.wait_for_load_state("networkidle")
    return ctx, pg


def hidrat_borang(pg: Page) -> None:
    pg.wait_for_function("() => !!document.querySelector('main form') && "
                         "Object.keys(document.querySelector('main form')).some(k => k.startsWith('__react'))",
                         timeout=60_000)


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-sesi-{nama}.png"))


def ungkapan_kiraan(mesej: str) -> re.Pattern:
    return re.compile(re.escape(mesej).replace(re.escape("{hadir}"), r"\d+").replace(re.escape("{dijangka}"), r"\d+"))


def baris(pg: Page, label_senarai: str):
    return pg.locator(f'ul[aria-label="{label_senarai}"] > li')


def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    url, slug, db = a.url, benih["organisasi"][0]["slug"], Path(a.db)
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    h = m["hadir"]
    status = [m["status"]["hadir"][k] for k in ("dibuka", "belumMula", "ditutup")]
    kiraan = ungkapan_kiraan(h["senarai"]["kiraan"])
    had_tajuk = baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["borang"]["panjangTajukMaks"]
    ralat_tajuk = m["ralat"]["hadir"]["sesi"]["tajuk"].replace("{had}", str(had_tajuk))
    tajuk = f"{AWALAN}{run}-{label}"
    kata = benih["kataLaluanDemo"]
    halaman = f"{url}/{lang}/o/{slug}"

    # (a) staf: list rows with state text and the count, the open link, no overflow.
    ctx, pg = masuk(b, opts, url, lang, slug, emel(benih, "staf"), kata)
    pg.wait_for_selector(f'ul[aria-label="{h["senarai"]["labelSenarai"]}"]', timeout=30_000)
    teks_baris = [t.replace("\n", " ") for t in baris(pg, h["senarai"]["labelSenarai"]).all_inner_texts()]
    pautan = pg.locator('main a[href$="/sesi/baharu"]')
    ukur = pg.evaluate(UKUR_JS)
    ada = [t for t in teks_baris if any(x in t for x in status) and kiraan.search(t)]
    s.rekod(f"(a) {label} staf: baris sesi dengan status dan kiraan, pautan buka, tiada limpahan",
            len(ada) >= 1 and pautan.count() == 1 and pautan.first.inner_text().strip() == h["senarai"]["buka"]
            and ukur["sw"] <= ukur["cw"],
            {"baris": len(teks_baris), "dengan_status_dan_kiraan": len(ada), "pautan": pautan.count(), "sw": ukur["sw"],
             "cw": ukur["cw"], "contoh": ada[:1]})
    gambar(pg, d, f"{label}-senarai-staf")
    if opts.get("viewport", {}).get("width") == 320:
        s.rekod(f"(e) {label} senarai: sentuh >= {TINGGI_SENTUH} px, tiada limpahan",
                ukur["sw"] <= ukur["cw"] and not ukur["kecil"], ukur)
    if opts.get("viewport", {}).get("width", 0) >= 1024:
        # (f) one column template for every row: the cells start at the same x, and the start time is one line.
        lj = pg.evaluate(LAJUR_JS)
        jarak = {k: round(max(v) - min(v), 1) for k, v in lj["kiri"].items() if v}
        sebaris = [m["tinggi"] <= 1.5 * m["barisTinggi"] for m in lj["mula"]]
        xy_sebaris = [m["tinggi"] <= 1.5 * m["barisTinggi"] for m in lj["kiraanXy"]]
        tambahan_sebaris = [m["tinggi"] <= 1.5 * m["barisTinggi"] for m in lj["kiraanTambahan"]]
        s.rekod(f"(f) {label} lajur sejajar (+-{TOL_LAJUR} px) dan masa mula satu baris",
                lj["baris"] >= 2 and len(jarak) == 4 and all(j <= TOL_LAJUR for j in jarak.values())
                and bool(sebaris) and all(sebaris) and lj["sw"] <= lj["cw"],
                {"baris": lj["baris"], "beza_kiri": jarak, "kiri_mula": [round(x, 1) for x in lj["kiri"]["mula"]],
                 "tinggi_mula": [(round(m["tinggi"], 1), round(m["barisTinggi"], 1)) for m in lj["mula"]]})
        s.rekod(f"(f) {label} kiraan 'x daripada y' dan '+n tambahan' satu baris, sekurang-kurangnya satu baris bertambahan",
                bool(xy_sebaris) and all(xy_sebaris) and len(tambahan_sebaris) >= 1 and all(tambahan_sebaris),
                {"xy": [(m["teks"], round(m["tinggi"], 1), round(m["barisTinggi"], 1)) for m in lj["kiraanXy"]],
                 "tambahan": [(m["teks"], round(m["tinggi"], 1), round(m["barisTinggi"], 1))
                              for m in lj["kiraanTambahan"]]})

    # (b) empty title: field error, aria-describedby, focus (fully visible between the bars), values kept, nothing created.
    sebelum = bil_sesi(db, slug)
    pautan.first.click()
    pg.wait_for_url(re.compile(r"/sesi/baharu$"), timeout=60_000)
    hidrat_borang(pg)
    panjang = pg.get_by_label(h["buka"]["panjang"], exact=True)
    panjang.fill("45")
    pg.get_by_role("button", name=h["buka"]["hantar"], exact=True).click()
    medan = pg.get_by_label(h["buka"]["tajukMedan"], exact=True)
    pg.wait_for_selector('[id$="-tajuk-ralat"]', timeout=30_000)
    pg.wait_for_function("() => document.activeElement && document.activeElement.id.endsWith('-tajuk')", timeout=10_000)
    id_ralat = pg.locator('[id$="-tajuk-ralat"]').first.get_attribute("id")
    teks_ralat = pg.locator('[id$="-tajuk-ralat"]').first.inner_text().strip()
    desc = medan.get_attribute("aria-describedby") or ""
    fokus = pg.evaluate("() => document.activeElement.id")
    pg.wait_for_timeout(200)  # the scroll that follows the focus is synchronous; this only lets WebKit settle
    kotak = pg.evaluate(FOKUS_JS)
    tampak = kotak["atas"] >= kotak["barBawah"] - 0.5 and kotak["bawah"] <= kotak["ruangBawah"] + 0.5
    s.rekod(f"(b) {label} tajuk kosong -> ralat terjemahan, aria-describedby, fokus, nilai kekal, tiada sesi baharu",
            teks_ralat == ralat_tajuk and id_ralat in desc.split() and fokus == medan.get_attribute("id")
            and panjang.input_value() == "45" and bil_sesi(db, slug) == sebelum,
            {"ralat": teks_ralat, "dijangka": ralat_tajuk, "describedby": desc, "fokus": fokus,
             "panjang": panjang.input_value(), "sesi_sebelum": sebelum, "sesi_selepas": bil_sesi(db, slug)})
    s.rekod(f"(b) {label} input tajuk difokus tampak: atas >= bawah bar, bawah <= nav bawah / innerHeight", tampak,
            bulat(kotak))
    gambar(pg, d, f"{label}-borang-ralat")
    # (b) twice: an out-of-range length (bound from config) with the title still empty shows BOTH errors, title has focus.
    had_p = baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["hadirHad"]["panjangSesiMinit"]
    ralat_panjang = (m["ralat"]["hadir"]["sesi"]["panjang"]
                     .replace("{min}", str(max(had_p["min"], 1))).replace("{maks}", str(had_p["maks"])))
    panjang.fill(str(had_p["maks"] + 1))
    sebelum2 = bil_sesi(db, slug)
    pg.get_by_role("button", name=h["buka"]["hantar"], exact=True).click()
    pg.wait_for_function("() => document.querySelector('[id$=\"-panjang-ralat\"]') && "
                         "document.querySelector('[id$=\"-tajuk-ralat\"]') && "
                         "document.activeElement && document.activeElement.id.endsWith('-tajuk')", timeout=30_000)
    t2 = pg.locator('[id$="-tajuk-ralat"]').first.inner_text().strip()
    p2 = pg.locator('[id$="-panjang-ralat"]').first.inner_text().strip()
    s.rekod(f"(b) {label} tajuk kosong + panjang di luar had -> kedua-dua ralat, fokus pada tajuk, tiada sesi baharu",
            t2 == ralat_tajuk and p2 == ralat_panjang and pg.evaluate("() => document.activeElement.id") == medan.get_attribute("id")
            and bil_sesi(db, slug) == sebelum2,
            {"ralat_tajuk": t2, "ralat_panjang": p2, "dijangka_panjang": ralat_panjang, "panjang_dihantar": had_p["maks"] + 1})
    panjang.fill("45")
    if opts.get("viewport", {}).get("width") == 320:
        ukur = pg.evaluate(UKUR_JS)
        s.rekod(f"(e) {label} borang: sentuh >= {TINGGI_SENTUH} px, tiada limpahan",
                ukur["sw"] <= ukur["cw"] and not ukur["kecil"], ukur)

    # (c) valid title, defaults: lands on the list, the sesi is listed as open.
    medan.fill(tajuk)
    pg.get_by_role("button", name=h["buka"]["hantar"], exact=True).click()
    pg.wait_for_url(lambda u: urlparse(u).path == f"/{lang}/o/{slug}", timeout=60_000)
    pg.wait_for_selector(f'ul[aria-label="{h["senarai"]["labelSenarai"]}"]', timeout=30_000)
    baru = baris(pg, h["senarai"]["labelSenarai"]).filter(has=pg.locator("h2", has_text=tajuk))
    teks_baru = baru.first.inner_text().replace("\n", " ") if baru.count() else ""
    s.rekod(f"(c) {label} sesi baharu disenaraikan sebagai dibuka",
            baru.count() == 1 and m["status"]["hadir"]["dibuka"] in teks_baru and bool(kiraan.search(teks_baru)),
            {"baris": baru.count(), "teks": teks_baru})
    gambar(pg, d, f"{label}-senarai-baharu")
    ctx.close()

    # (d) pengguna: no open link, no counts, only open rows, the new sesi is there.
    ctx, pg = masuk(b, opts, url, lang, slug, emel(benih, "pengguna"), kata)
    pg.wait_for_selector(f'ul[aria-label="{h["senarai"]["labelSenarai"]}"]', timeout=30_000)
    semua = [t.replace("\n", " ") for t in baris(pg, h["senarai"]["labelSenarai"]).all_inner_texts()]
    utama = pg.inner_text("main")
    s.rekod(f"(d) {label} pengguna: tiada pautan buka, tiada kiraan, hanya sesi dibuka, sesi baharu ada",
            pg.locator('main a[href*="/sesi/baharu"]').count() == 0 and not kiraan.search(utama)
            and all(m["status"]["hadir"]["dibuka"] in t for t in semua) and any(tajuk in t for t in semua),
            bulat({"baris": len(semua), "ada_baharu": any(tajuk in t for t in semua)}))
    gambar(pg, d, f"{label}-senarai-pengguna")
    ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default=os.environ.get("HADIR_URL", "http://localhost:3102"))
    ap.add_argument("--db", default=os.environ.get("HADIR_DB", str(AKAR / "state" / "rangka.db")))
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    a = ap.parse_args()
    benih = baca_json(AKAR / "packages/teras/benih.json")
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    db = Path(a.db)

    def pada_sigterm(_signum, _frame) -> None:
        print(f"SIGTERM: {bersihkan(db)} sesi e2e dipadam", flush=True)
        sys.exit(143)

    signal.signal(signal.SIGTERM, pada_sigterm)
    s = Semakan()
    mula = time.time()
    run = int(mula)
    try:
        print(f"sesi e2e lama dipadam: {bersihkan(db)}", flush=True)
        with sync_playwright() as p:
            b = p.webkit.launch()
            muka = [
                ("iphone13-ms", "ms", dict(**p.devices["iPhone 13"])),
                ("320-en", "en", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True,
                                      has_touch=True)),
                ("1440-ms", "ms", dict(viewport={"width": 1440, "height": 900})),
                ("1440-en", "en", dict(viewport={"width": 1440, "height": 900})),
            ]
            for label, lang, opts in muka:
                semak_muka(s, b, opts, label, lang, a, benih, d, run)
            b.close()
    finally:
        print(f"sesi e2e dipadam: {bersihkan(db)}", flush=True)
    print(f"masa {round(time.time() - mula)} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    return 1 if s.gagal else 0


if __name__ == "__main__":
    sys.exit(main())

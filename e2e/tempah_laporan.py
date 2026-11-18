"""Usage report of Tempah (task 21, R13, P15) — WebKit, run from `tempah-bar-geometri.py --aliran laporan`.

The report is checked against an oracle computed HERE from the stored organisation settings, not from app code:
a test week far in the future (no demo bookings there) gets two e2e bookings on one sumber written straight into
the DB — one `diluluskan` (60 min) and one `menunggu` (30 min). Expected on that row: 1 approved booking, 1.0 booked
hour, available hours = sum of the opening windows of the week from `waktuOperasi`, utilisation = 60 / available.
Per face (iPhone 13 in ms, 320x640 in en): staf gets the refusal panel and no table; the pentadbir sees the table
with the expected figures, no page overflow (the table scrolls in its own box), no target under 44 px; the
Month switch keeps the figures; the previous week has 0 bookings on that row. 1440x900: one screenshot.
The CSV download of the same week is checked by `tempah_csv` (task 22).
Every e2e row (title prefix `e2e-`) is deleted at the end by the caller's cleanup; the CSV module removes its own row.
"""

from __future__ import annotations

import datetime as dt
import json
import sqlite3
import uuid
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import Page

import tempah_csv
from tempah_kelulusan import HALAMAN_JS, buka

HARI = ("isn", "sel", "rab", "kha", "jum", "sab", "aha")  # Monday = 0, the keys of waktuOperasi

# Cells of every body row of the first table in main, as text; the first cell is the sumber name.
JADUAL_JS = """() => {
  const t = document.querySelector('main table');
  if (!t) return null;
  const kotak = t.parentElement;
  return { baris: [...t.querySelectorAll('tbody tr')].map(r => [...r.children].map(c => c.innerText.trim())),
           kotakSw: kotak.scrollWidth, kotakCw: kotak.clientWidth, kotakOx: getComputedStyle(kotak).overflowX };
}"""


def tetapan_org(db: Path, slug: str) -> tuple[str, dict]:
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as c:
        org, data = c.execute("SELECT o.id, t.data FROM organisasi o JOIN tetapan t ON t.organisasi_id = o.id "
                              "WHERE o.slug = ?", (slug,)).fetchone()
    return org, json.loads(data)


def minit(jam: str) -> int:
    h, m = jam.split(":")
    return int(h) * 60 + int(m)


def minggu_ujian(mula_minggu: int) -> dt.date:
    """First day of a week about five years ahead (outside any booking window and the demo data)."""
    d = dt.date.today() + dt.timedelta(days=5 * 365)
    return d - dt.timedelta(days=(d.isoweekday() - mula_minggu) % 7)


def tersedia_minggu(waktu: dict, zon: str, mula: dt.date) -> int:
    """Real minutes the place is open in the 7 days from `mula` (closed day = 0)."""
    jumlah = 0
    for i in range(7):
        d = mula + dt.timedelta(days=i)
        w = waktu.get(HARI[d.weekday()])
        if not w:
            continue
        z = ZoneInfo(zon)
        a = dt.datetime.combine(d, dt.time()) + dt.timedelta(minutes=minit(w["buka"]))
        b = dt.datetime.combine(d, dt.time()) + dt.timedelta(minutes=minit(w["tutup"]))
        jumlah += round((b.replace(tzinfo=z).timestamp() - a.replace(tzinfo=z).timestamp()) / 60)
    return jumlah


def sisip_tempahan(db: Path, org: str, slug: str, emel_staf: str, zon: str, hari: dt.date, buka_jam: str,
                   awalan: str) -> tuple[str, str]:
    """Writes the two e2e bookings; returns (sumber id, sumber ms name)."""
    z = ZoneInfo(zon)
    mula = dt.datetime.combine(hari, dt.time(), tzinfo=z) + dt.timedelta(minutes=minit(buka_jam))
    with sqlite3.connect(db, timeout=30) as c:
        sumber, nama = c.execute("SELECT id, nama_ms FROM sumber WHERE organisasi_id = ? AND aktif = 1 "
                                 "ORDER BY nama_ms LIMIT 1", (org,)).fetchone()
        pengguna = c.execute("SELECT id FROM pengguna WHERE email = ?", (emel_staf,)).fetchone()[0]
        kini = int(dt.datetime.now(dt.timezone.utc).timestamp() * 1000)
        for status, ofset, panjang in (("diluluskan", 0, 60), ("menunggu", 120, 30)):
            a = mula + dt.timedelta(minutes=ofset)
            b = a + dt.timedelta(minutes=panjang)
            c.execute("INSERT INTO tempahan (id, organisasi_id, sumber_id, pengguna_id, mula, tamat, tajuk, status, "
                      "dicipta_pada, dikemas_kini_pada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                      (str(uuid.uuid4()), org, sumber, pengguna, int(a.timestamp() * 1000), int(b.timestamp() * 1000),
                       f"{awalan}-laporan-{status}", status, kini, kini))
    return sumber, nama


def satu_perpuluhan(x: float) -> float:
    """One decimal, half away from zero — how `Intl.NumberFormat` rounds (Python `round` would give 40.2 for 40.25)."""
    return float(Decimal(repr(x)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def nombor(teks: str) -> float | None:
    t = "".join(ch for ch in teks.replace(",", ".") if ch.isdigit() or ch == ".")
    try:
        return float(t)
    except ValueError:
        return None


def baris_sumber(j: dict | None, nama: str) -> list[str] | None:
    if not j:
        return None
    return next((r for r in j["baris"] if r and nama in r[0]), None)


def jalan(s, b, h: dict) -> None:
    """`h` = helpers and data from the geometry script (see `tempah_kelulusan.jalan`) plus `db` and `konfig`."""
    url, slug, db = h["url"], h["slug"], h["db"]
    org, tet = tetapan_org(db, slug)
    zon, waktu = tet["zonMasa"], tet["waktuOperasi"]
    mula_minggu = h["konfig"]["tetapan"]["laporan"]["mulaMinggu"]
    minggu = minggu_ujian(mula_minggu)
    hari_buka = next(minggu + dt.timedelta(days=i) for i in range(7)
                     if waktu.get(HARI[(minggu + dt.timedelta(days=i)).weekday()]))
    buka_jam = waktu[HARI[hari_buka.weekday()]]["buka"]
    sumber, nama_ms = sisip_tempahan(db, org, slug, h["emel"]["staf"], zon, hari_buka, buka_jam, h["awalan"])
    mula_ms = int(dt.datetime.now(dt.timezone.utc).timestamp() * 1000)
    formula = tempah_csv.sisip_formula(db, org, sumber, h["emel"]["staf"], zon, hari_buka, buka_jam, h["awalan"])
    h["bersih_csv"] = lambda: tempah_csv.bersihkan(db, org, formula, minggu.isoformat(), mula_ms)
    tajuk = {st: f"{h['awalan']}-laporan-{st}" for st in ("diluluskan", "menunggu")} | {"formula": formula}
    mula_lulus = minit(buka_jam)
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as c:
        nama_en = c.execute("SELECT nama_en FROM sumber WHERE organisasi_id = ? AND nama_ms = ?",
                            (org, nama_ms)).fetchone()[0]
    tersedia = tersedia_minggu(waktu, zon, minggu)
    jangka = {"bil": 1.0, "jam": 1.0, "tersedia": satu_perpuluhan(tersedia / 60),
              "peratus": satu_perpuluhan(60 / tersedia * 100)}

    muka = [
        ("iphone13", "ms", dict(**h["peranti"]["iPhone 13"])),
        ("320", "en", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)),
    ]
    for nama, lang, opts in muka:
        m = h["mesej"](lang)
        label = f"{nama}-{lang}"
        nama_s = nama_ms if lang == "ms" else nama_en
        halaman = f"{url}/{lang}/o/{slug}/laporan?tempoh=minggu&tarikh={hari_buka.isoformat()}"

        ctx, pg = h["masuk"](b, opts, url, lang, slug, h["tarikh"], h["emel"]["staf"], h["kata"])
        buka(pg, halaman)
        tempah_csv.semak_staf(s, ctx, label, tempah_csv.url_csv(url, lang, slug, hari_buka.isoformat()),
                              list(tajuk.values()))
        s.rekod(f"(l) {label} staf ditolak, tiada jadual",
                m["tempah"]["tetapan"]["tiadaAkses"]["tajuk"] in pg.inner_text("main")
                and pg.locator("main table").count() == 0, {})
        semak(s, pg, f"{label}-staf", h)
        ctx.close()

        ctx, pg = h["masuk"](b, opts, url, lang, slug, h["tarikh"], h["emel"]["pentadbir"], h["kata"])
        buka(pg, halaman)
        j = pg.evaluate(JADUAL_JS)
        r = baris_sumber(j, nama_s)
        dapat = None if r is None or len(r) < 5 else {
            "bil": nombor(r[1]), "jam": nombor(r[2]), "tersedia": nombor(r[3]), "peratus": nombor(r[4])}
        s.rekod(f"(l) {label} angka minggu = oracle", dapat == jangka, {"dapat": dapat, "jangka": jangka, "baris": r})
        s.rekod(f"(l) {label} jadual menatal dalam kotaknya sendiri",
                j is not None and (j["kotakSw"] <= j["kotakCw"] or j["kotakOx"] in ("auto", "scroll")),
                {k: v for k, v in (j or {}).items() if k != "baris"})
        if nama == "iphone13":  # 390 px: all five columns fit, the utilisation figure is never clipped
            s.rekod(f"(l) {label} lima lajur muat tanpa tatal",
                    j is not None and j["kotakSw"] <= j["kotakCw"], {k: v for k, v in (j or {}).items() if k != "baris"})
        semak(s, pg, f"{label}-pentadbir-minggu", h)
        tempah_csv.semak_pentadbir(s, pg, label, m, {
            "db": db, "org": org, "dari": minggu.isoformat(), "tajuk": tajuk, "nama": nama_s, "awalan": h["awalan"],
            "hari": hari_buka.isoformat(), "mula": f"{mula_lulus // 60:02d}:{mula_lulus % 60:02d}",
            "tamat": f"{(mula_lulus + 60) // 60:02d}:{(mula_lulus + 60) % 60:02d}", "gambar": h["gambar"]})

        # Month containing the same day: the menunggu booking still adds nothing; bil and booked hours unchanged.
        buka(pg, halaman.replace("tempoh=minggu", "tempoh=bulan"))
        r = baris_sumber(pg.evaluate(JADUAL_JS), nama_s)
        s.rekod(f"(l) {label} bulan: 1 diluluskan, 1.0 jam",
                r is not None and nombor(r[1]) == 1 and nombor(r[2]) == 1.0, {"baris": r})
        semak(s, pg, f"{label}-pentadbir-bulan", h)

        sebelum = (hari_buka - dt.timedelta(days=7)).isoformat()
        buka(pg, f"{url}/{lang}/o/{slug}/laporan?tempoh=minggu&tarikh={sebelum}")
        r = baris_sumber(pg.evaluate(JADUAL_JS), nama_s)
        s.rekod(f"(l) {label} minggu sebelum: 0 tempahan", r is not None and nombor(r[1]) == 0, {"baris": r})
        ctx.close()

    ctx, pg = h["masuk"](b, dict(viewport={"width": 1440, "height": 900}), url, "en", slug, h["tarikh"],
                         h["emel"]["pentadbir"], h["kata"])
    buka(pg, f"{url}/en/o/{slug}/laporan?tempoh=minggu&tarikh={hari_buka.isoformat()}")
    semak(s, pg, "1440-en-pentadbir", h)
    ctx.close()


def semak(s, pg: Page, label: str, h: dict) -> None:
    g = pg.evaluate(HALAMAN_JS)
    s.rekod(f"(l) {label} tiada limpahan, butang >= 44 px", g["sw"] <= g["cw"] and not g["kecil"], g)
    h["gambar"](pg, label)


def jalan_selamat(s, b, h: dict) -> None:
    try:
        jalan(s, b, h)
    except Exception as e:  # a broken step is a failed check with its message, not a crash without cleanup
        s.rekod(f"(l) aliran laporan berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})
    finally:
        if "bersih_csv" in h:
            h["bersih_csv"]()


__all__ = ["jalan_selamat"]

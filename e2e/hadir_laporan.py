#!/usr/bin/env python3
"""Attendance report, `/o/<slug>/laporan` (task 32 part 2, R13 R10 R14) — WebKit.

Faces: iPhone 13 (ms), 320x640 (en), 1440x900 (ms). Per face, each check is printed as LULUS/GAGAL with measurements:
  setup: staf opens TWO `e2e-` sesi through the form (default expected list: the members with the pengguna role). In the
      database sesi A gets a `hadir` row for the pengguna, a `lewat` row for another expected member and an EXTRA row for
      the staf (not expected), and is closed; sesi B stays open within its time, with a `hadir` row for the pengguna;
  (a) pentadbir, this week: the row of each `e2e-` sesi shows expected, hadir, lewat, absent, extras and the percentage
      (one decimal) computed IN THIS SCRIPT from the database rows (expected = jangkaan, present = kehadiran of expected
      people, extras apart, final = stored `ditutup` or past its end); the open sesi carries the "not final" tag and the
      closed one does not; the total row names the not-final count;
  (b) the per-person rows of the `lewat` person and of the pengguna equal the independent per-person figures for the same
      week (final sesi only: expected, attended = hadir + lewat, lewat, percentage; the open sesi only in the not-final
      column), and the `lewat` person counts sesi A as attended;
  (c) staf and pengguna: the refusal panel with the back link; the HTML holds no table, no number column, no name of
      another member and no `e2e-` title;
  (d) the week/month switch and the previous/next links change `?tempoh`/`?tarikh` and the period text (the month links
      land on the first day of the previous or next month); a week far in the past with no sesi in the database shows the
      empty state with the "open a sesi" link;
  (e) every numeric cell (header and body, both tables) has text-align right/end and font-variant-numeric tabular-nums;
  (f) layout of the pentadbir page: scrollWidth <= clientWidth (also after scrolling to the end; the tables scroll only in
      their own region), touch targets >= 44 px, at 1440 the main content is <= 960 px wide;
  (g) look of the tables: at 1440 each `[data-skrol]` region has scrollWidth <= clientWidth + 1; at every face each
      `[data-lajur="mula"] time` is on one line (height < 1.6 x line-height); on phone faces each row header is >= 150 px
      wide and has `position: sticky`.
Screenshots of (a) go to --gambar. Waits are by conditions, never fixed sleeps. Every sesi this script creates (title prefix
`e2e-`) is deleted at the end and on SIGTERM, with its jangkaan, kod, kehadiran, cubaan and audit rows.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_laporan.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB; screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR. Accounts, names and
password come from packages/teras/benih.json (first organisation); texts from apps/hadir/mesej/<lang>.json; the first
weekday of a week from apps/hadir/konfig.json.
"""

from __future__ import annotations

import re
import sys
import time
from datetime import date, datetime, time as jam, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import Page, expect

from hadir_asas import buka_sesi, jalan_suite, muka_biasa, sambung
from hadir_kehadiran import id_dan_nama, semak_susun
from hadir_layout import AKAR, Semakan, baca_json
from hadir_saya import ada_jangkaan, id_org, sisip_kehadiran, tutup_db, zon_org
from hadir_sesi import AWALAN, bersihkan, emel, masuk

TAMAT = 60_000
NOMBOR = ["dijangka", "hadir", "lewat", "tidakHadir", "tambahan", "peratus", "hadirJumlah", "belumMuktamad"]

NOMBOR_JS = """(nama) => [...document.querySelectorAll('main [data-jadual] [data-lajur]')]
  .filter(e => nama.includes(e.dataset.lajur) && (e.tagName === 'TD' || e.tagName === 'TH'))
  .map(e => { const g = getComputedStyle(e); return { l: e.dataset.lajur, a: g.textAlign, v: g.fontVariantNumeric }; })"""


# ---- the independent oracle: SQL and arithmetic written here, not taken from the service -----------------------------

def peratus(x: int, y: int) -> Decimal | None:
    """One decimal, halves up, as the page shows it; None when nobody was expected."""
    return None if y == 0 else (Decimal(100 * x) / Decimal(y)).quantize(Decimal("0.1"), ROUND_HALF_UP)


def muktamad(status: str, mula: int, panjang_minit: int, sekarang: int) -> bool:
    return status == "ditutup" or mula + panjang_minit * 60_000 <= sekarang


def rajah_sesi(db: Path, sid: str, sekarang: int) -> dict:
    with sambung(db) as c:
        status, mula, panjang = c.execute("SELECT status, mula, panjang_minit FROM sesi_hadir WHERE id = ?", (sid,)).fetchone()
        jangka = {r[0] for r in c.execute("SELECT pengguna_id FROM jangkaan WHERE sesi_id = ?", (sid,))}
        baris = c.execute("SELECT pengguna_id, status FROM kehadiran WHERE sesi_id = ?", (sid,)).fetchall()
    dalam = [r for r in baris if r[0] in jangka]
    hadir, lewat = sum(1 for r in dalam if r[1] == "hadir"), sum(1 for r in dalam if r[1] == "lewat")
    return {"y": len(jangka), "hadir": hadir, "lewat": lewat, "tidakHadir": len(jangka) - hadir - lewat,
            "tambahan": len(baris) - len(dalam), "peratus": peratus(hadir + lewat, len(jangka)),
            "muktamad": muktamad(status, mula, panjang, sekarang)}


def rajah_orang(db: Path, org_id: str, pid: str, dari: int, hingga: int, sekarang: int) -> dict:
    with sambung(db) as c:
        sesi = c.execute("SELECT s.id, s.status, s.mula, s.panjang_minit FROM sesi_hadir s JOIN jangkaan j "
                         "ON j.sesi_id = s.id AND j.organisasi_id = s.organisasi_id "
                         "WHERE s.organisasi_id = ? AND j.pengguna_id = ? AND s.mula >= ? AND s.mula < ?",
                         (org_id, pid, dari, hingga)).fetchall()
        status = {r[0]: r[1] for r in c.execute(
            "SELECT sesi_id, status FROM kehadiran WHERE organisasi_id = ? AND pengguna_id = ?", (org_id, pid))}
    dijangka = hadir = lewat = belum = 0
    for sid, st, mula, panjang in sesi:
        if not muktamad(st, mula, panjang, sekarang):
            belum += 1
            continue
        dijangka += 1
        hadir += status.get(sid) == "hadir"
        lewat += status.get(sid) == "lewat"
    return {"dijangka": dijangka, "hadirJumlah": hadir + lewat, "lewat": lewat, "belumMuktamad": belum,
            "peratus": peratus(hadir + lewat, dijangka)}


def julat_minggu(zon: str, mula_minggu: int, hari: date) -> tuple[date, int, int]:
    """First local day of the week of `hari` and its UTC range [dari, hingga) in ms, cut at local midnight."""
    awal = hari - timedelta(days=(hari.isoweekday() - mula_minggu) % 7)
    z = ZoneInfo(zon)
    ms = lambda d: int(datetime.combine(d, jam(0), tzinfo=z).timestamp() * 1000)
    return awal, ms(awal), ms(awal + timedelta(days=7))


def bil_sesi_dalam(db: Path, org_id: str, dari: int, hingga: int) -> int:
    with sambung(db) as c:
        return c.execute("SELECT count(*) FROM sesi_hadir WHERE organisasi_id = ? AND mula >= ? AND mula < ?",
                         (org_id, dari, hingga)).fetchone()[0]


def bulan_lain(hari: date, tambah: int) -> date:
    """First day of the month `tambah` months from the month of `hari`."""
    n = hari.year * 12 + hari.month - 1 + tambah
    return date(n // 12, n % 12 + 1, 1)


# ---- reading the page ------------------------------------------------------------------------------------------------

def teks_peratus(teks: str) -> Decimal | None:
    m = re.search(r"\d+[.,]\d", teks)
    return Decimal(m.group().replace(",", ".")) if m else None


def sel(baris, lajur: str) -> str:
    return baris.locator(f'td[data-lajur="{lajur}"]').inner_text().strip()


def baca_sesi(baris) -> dict:
    return {"y": int(sel(baris, "dijangka")), "hadir": int(sel(baris, "hadir")), "lewat": int(sel(baris, "lewat")),
            "tidakHadir": int(sel(baris, "tidakHadir")), "tambahan": int(sel(baris, "tambahan")),
            "peratus": teks_peratus(sel(baris, "peratus"))}


def baca_orang(baris) -> dict:
    return {"dijangka": int(sel(baris, "dijangka")), "hadirJumlah": int(sel(baris, "hadirJumlah")),
            "lewat": int(sel(baris, "lewat")), "belumMuktamad": int(sel(baris, "belumMuktamad")),
            "peratus": teks_peratus(sel(baris, "peratus"))}


def muat(pg: Page, url: str, tunggu: str = "main h1") -> None:
    pg.goto(url, wait_until="networkidle", timeout=120_000)
    pg.wait_for_selector(tunggu, timeout=TAMAT)


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-laporan-{nama}.png"), full_page=True)


def ungkapan(mesej: str, **nilai: str) -> re.Pattern:
    p = re.escape(mesej)
    for k, v in nilai.items():
        p = p.replace(re.escape("{" + k + "}"), v)
    return re.compile(p)


# ---- one face ----------------------------------------------------------------------------------------------------------

def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    url, slug, db = a.url, benih["organisasi"][0]["slug"], Path(a.db)
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    ml = m["hadir"]["laporan"]
    kata = benih["kataLaluanDemo"]
    mula_minggu = baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["laporan"]["mulaMinggu"]
    lebar = opts.get("viewport", {}).get("width", 0)
    ahli = benih["organisasi"][0]["ahli"]
    org_id, zon = id_org(db, slug), zon_org(db, slug)
    staf_id, staf_nama = id_dan_nama(db, emel(benih, "staf"))
    p_id, p_nama = id_dan_nama(db, emel(benih, "pengguna"))
    lain_id, lain_nama = id_dan_nama(db, next(x["emel"] for x in ahli if x["nama"] == "Pengguna Cempaka 2"))
    halaman = f"{url}/{lang}/o/{slug}/laporan?tempoh=minggu"

    ctx_s, pg_s = masuk(b, opts, url, lang, slug, emel(benih, "staf"), kata)
    sid_a = buka_sesi(s, pg_s, lang, slug, url, m, f"{AWALAN}{run}-{label}-lap-a", label, tanda="l1")
    sid_b = buka_sesi(s, pg_s, lang, slug, url, m, f"{AWALAN}{run}-{label}-lap-b", label, tanda="l2")
    if sid_a is None or sid_b is None:
        ctx_s.close()
        return
    syarat = (ada_jangkaan(db, sid_a, p_id) and ada_jangkaan(db, sid_a, lain_id) and ada_jangkaan(db, sid_b, p_id)
              and ada_jangkaan(db, sid_b, lain_id) and not ada_jangkaan(db, sid_a, staf_id))
    s.rekod(f"(setup) {label} jangkaan: pengguna dan ahli lain dijangka dalam kedua-dua sesi, staf tidak", syarat,
            {"sid_a": sid_a, "sid_b": sid_b})
    sekarang = int(time.time() * 1000)
    sisip_kehadiran(db, sid_a, p_id, "hadir", sekarang, None)
    sisip_kehadiran(db, sid_a, lain_id, "lewat", sekarang, None)
    sisip_kehadiran(db, sid_a, staf_id, "hadir", sekarang, None, dijangka=0)  # the extra
    sisip_kehadiran(db, sid_b, p_id, "hadir", sekarang, None)  # attendance in an open sesi: shown, not counted per person
    tutup_db(db, sid_a)

    # (a) pentadbir: each e2e sesi row equals the oracle from the database rows.
    ctx_p, pg = masuk(b, opts, url, lang, slug, emel(benih, "pentadbir"), kata)
    muat(pg, halaman, f'[data-sesi="{sid_b}"]')
    pg.locator(f'[data-sesi="{sid_a}"]').wait_for(timeout=TAMAT)
    sekarang = int(time.time() * 1000)
    hasil: dict[str, tuple[dict, dict, bool, bool]] = {}
    for nama, sid in (("A", sid_a), ("B", sid_b)):
        baris = pg.locator(f'[data-sesi="{sid}"]')
        orakel = rajah_sesi(db, sid, sekarang)
        halaman_baris = baca_sesi(baris)
        tag = baris.locator("[data-belum-muktamad]")
        tag_ok = (tag.count() == 1 and tag.inner_text().strip() == ml["belumMuktamad"]) if not orakel["muktamad"] \
            else tag.count() == 0
        kiri = {k: orakel[k] for k in ("y", "hadir", "lewat", "tidakHadir", "tambahan", "peratus")}
        hasil[nama] = (kiri, halaman_baris, tag_ok, orakel["muktamad"])
    s.rekod(f"(a) {label} baris sesi A (ditutup) dan B (dibuka) = kiraan dan peratus dari pangkalan data; B bertanda "
            f"'{ml['belumMuktamad']}', A tidak",
            all(r[0] == r[1] and r[2] for r in hasil.values()) and hasil["A"][3] and not hasil["B"][3],
            {n: {"db": {k: str(v) for k, v in r[0].items()}, "halaman": {k: str(v) for k, v in r[1].items()},
                 "tag": r[2], "muktamad": r[3]} for n, r in hasil.items()})
    jumlah = pg.locator('[data-jumlah="sesi"] td[data-lajur="catatan"]').inner_text().strip()
    bil_belum = int(next(iter(re.findall(r"\d+", jumlah)), "0"))
    with sambung(db) as c:
        belum_db = c.execute("SELECT count(*) FROM sesi_hadir WHERE organisasi_id = ? AND status = 'dibuka' AND mula + "
                             "panjang_minit * 60000 > ? AND mula >= ? AND mula < ?",
                             (org_id, sekarang, *julat_minggu(zon, mula_minggu, datetime.now(ZoneInfo(zon)).date())[1:])).fetchone()[0]
    s.rekod(f"(a) {label} baris jumlah: bilangan sesi belum muktamad = pangkalan data, tajuk '{ml['jumlahMuktamad']}'",
            bil_belum == belum_db and belum_db >= 1 and ungkapan(ml["belumMuktamadBil"], bil=r"\d+").search(jumlah) is not None
            and pg.locator('[data-jumlah="sesi"] th[scope="row"]').inner_text().strip() == ml["jumlahMuktamad"],
            {"halaman": bil_belum, "db": belum_db, "teks": jumlah})
    gambar(pg, d, f"{label}-sesi")

    # (b) per-person rows equal the independent per-person figures of the same week.
    hari = datetime.now(ZoneInfo(zon)).date()
    _, dari, hingga = julat_minggu(zon, mula_minggu, hari)
    orang = {}
    for nama, pid in (("lewat", lain_id), ("pengguna", p_id)):
        baris = pg.locator(f'[data-orang="{pid}"]')
        baris.wait_for(timeout=TAMAT)
        orang[nama] = (rajah_orang(db, org_id, pid, dari, hingga, sekarang), baca_orang(baris),
                       baris.locator("th").inner_text().strip())
    lewat_ok = orang["lewat"][1]["lewat"] >= 1 and orang["lewat"][1]["hadirJumlah"] >= 1 \
        and orang["lewat"][1]["belumMuktamad"] >= 1
    s.rekod(f"(b) {label} baris orang: dijangka (muktamad), dihadiri, lewat, peratus, belum muktamad = pangkalan data; "
            "orang 'lewat' dikira hadir; sesi dibuka hanya di lajur belum muktamad",
            all(r[0] == r[1] for r in orang.values()) and lewat_ok and orang["lewat"][2] == lain_nama
            and orang["pengguna"][2] == p_nama,
            {n: {"db": {k: str(v) for k, v in r[0].items()}, "halaman": {k: str(v) for k, v in r[1].items()},
                 "nama": r[2]} for n, r in orang.items()})

    # (e) numeric cells: right-aligned, tabular figures.
    gaya = pg.evaluate(NOMBOR_JS, NOMBOR)
    s.rekod(f"(e) {label} sel nombor (kepala dan badan, dua jadual): text-align kanan dan tabular-nums",
            len(gaya) > 0 and all(g["a"] in ("right", "end") and "tabular-nums" in g["v"] for g in gaya),
            {"bilangan": len(gaya), "salah": [g for g in gaya if g["a"] not in ("right", "end")
                                              or "tabular-nums" not in g["v"]][:5]})

    # (f) layout.
    semak_susun(s, pg, lebar, label, "laporan (pentadbir)")
    peranti_skrol = pg.evaluate("() => [...document.querySelectorAll('main [data-skrol]')].map(e => "
                                "({n: e.dataset.skrol, tab: e.tabIndex, label: !!e.getAttribute('aria-label')}))")
    s.rekod(f"(f) {label} setiap jadual dalam kawasan skrol yang boleh difokus dan bernama",
            len(peranti_skrol) == 2 and all(x["tab"] == 0 and x["label"] for x in peranti_skrol),
            {"kawasan": peranti_skrol})

    # (g) look of the tables: no sideways scroll at 1440, the start time on one line, titles not broken per word.
    ukuran = pg.evaluate("""() => ({
      skrol: [...document.querySelectorAll('main [data-skrol]')].map(e => ({n: e.dataset.skrol, sw: e.scrollWidth, cw: e.clientWidth})),
      mula: [...document.querySelectorAll('main [data-lajur="mula"] time')].map(e => {
        const g = getComputedStyle(e), h = e.getBoundingClientRect().height;
        const lh = parseFloat(g.lineHeight) || 1.2 * parseFloat(g.fontSize);
        return {t: e.textContent, h: Math.round(h * 10) / 10, lh: Math.round(lh * 10) / 10};
      }),
      kepala: [...document.querySelectorAll('main [data-jadual] th[scope="row"]')].map(e => ({
        t: e.textContent.slice(0, 30), w: Math.round(e.getBoundingClientRect().width), pos: getComputedStyle(e).position})),
    })""")
    if lebar == 1440:
        s.rekod(f"(g) {label} 1440: setiap kawasan jadual muat tanpa skrol ke tepi (scrollWidth <= clientWidth + 1)",
                len(ukuran["skrol"]) == 2 and all(x["sw"] <= x["cw"] + 1 for x in ukuran["skrol"]),
                {"kawasan": ukuran["skrol"]})
    s.rekod(f"(g) {label} setiap sel mula dalam satu baris (tinggi < 1.6 x tinggi baris)",
            len(ukuran["mula"]) >= 2 and all(x["h"] < 1.6 * x["lh"] for x in ukuran["mula"]),
            {"bilangan": len(ukuran["mula"]), "contoh": ukuran["mula"][:3]})
    if lebar < 640:
        sempit = [x for x in ukuran["kepala"] if x["w"] < 150]
        s.rekod(f"(g) {label} telefon: setiap pengepala baris >= 150 px lebar dan position sticky",
                len(ukuran["kepala"]) >= 3 and not sempit and all(x["pos"] == "sticky" for x in ukuran["kepala"]),
                {"bilangan": len(ukuran["kepala"]), "terlalu_sempit": sempit[:3],
                 "pos": sorted({x["pos"] for x in ukuran["kepala"]})})

    # (d) switch and links.
    teks_awal = pg.locator('main [aria-live="polite"]').inner_text().strip()
    pg.get_by_role("link", name=ml["bulan"], exact=True).click()
    pg.wait_for_url(lambda u: "tempoh=bulan" in u, timeout=TAMAT)
    live = pg.locator('main [aria-live="polite"]')
    expect(live).not_to_have_text(teks_awal, timeout=TAMAT)
    teks_bulan = live.inner_text().strip()
    semasa = pg.locator('main nav a[aria-current="page"]').all_inner_texts()
    pg.locator("main a[rel=prev]").click()
    sebelum_bulan = bulan_lain(hari, -1).isoformat()
    pg.wait_for_url(lambda u: f"tarikh={sebelum_bulan}" in u, timeout=TAMAT)
    teks_lalu = pg.locator('main [aria-live="polite"]').inner_text().strip()
    pg.locator("main a[rel=next]").click()
    selepas_bulan = bulan_lain(hari, 0).isoformat()
    pg.wait_for_url(lambda u: f"tarikh={selepas_bulan}" in u and "tempoh=bulan" in u, timeout=TAMAT)
    teks_balik = pg.locator('main [aria-live="polite"]').inner_text().strip()
    pg.get_by_role("link", name=ml["minggu"], exact=True).click()
    pg.wait_for_url(lambda u: "tempoh=minggu" in u, timeout=TAMAT)
    semasa_minggu = pg.locator('main nav a[aria-current="page"]').all_inner_texts()
    s.rekod(f"(d) {label} suis minggu/bulan dan pautan sebelum/seterusnya: ?tempoh dan ?tarikh berubah, teks tempoh berubah",
            semasa == [ml["bulan"]] and semasa_minggu == [ml["minggu"]] and teks_bulan != teks_awal
            and teks_lalu not in (teks_bulan, teks_awal) and teks_balik != teks_lalu,
            {"awal": teks_awal, "bulan": teks_bulan, "bulan_lalu": teks_lalu, "balik": teks_balik,
             "sebelum": sebelum_bulan, "selepas": selepas_bulan, "url": pg.url})

    # (d) a week far in the past with no sesi: the empty state with the "open a sesi" link.
    jauh = hari - timedelta(days=3 * 365)
    for _ in range(60):
        _, dj, hj = julat_minggu(zon, mula_minggu, jauh)
        if bil_sesi_dalam(db, org_id, dj, hj) == 0:
            break
        jauh -= timedelta(days=7)
    muat(pg, f"{url}/{lang}/o/{slug}/laporan?tempoh=minggu&tarikh={jauh.isoformat()}", "main h1")
    kosong = pg.get_by_text(ml["kosong"]["tajuk"], exact=True)
    kosong.wait_for(timeout=TAMAT)
    pautan = pg.locator('main a[href$="/sesi/baharu"]')
    s.rekod(f"(d) {label} minggu lampau tanpa sesi ({jauh.isoformat()}): keadaan kosong dan pautan '{ml['kosong']['pautan']}'",
            bil_sesi_dalam(db, org_id, dj, hj) == 0 and kosong.count() == 1 and pautan.count() == 1
            and pautan.inner_text().strip() == ml["kosong"]["pautan"] and pg.locator("main table").count() == 0,
            {"tarikh": jauh.isoformat(), "pautan": pautan.count(), "jadual": pg.locator("main table").count()})
    semak_susun(s, pg, lebar, label, "laporan kosong (pentadbir)")
    ctx_p.close()

    # (c) staf and pengguna: the refusal panel and nothing else.
    ctx_u, pg_u = masuk(b, opts, url, lang, slug, emel(benih, "pengguna"), kata)
    for nama, konteks, halaman_rol, sendiri in (("staf", ctx_s, pg_s, staf_nama), ("pengguna", ctx_u, pg_u, p_nama)):
        muat(halaman_rol, halaman, "main h1")
        halaman_rol.get_by_text(ml["tiadaAkses"]["tajuk"], exact=True).wait_for(timeout=TAMAT)
        html = konteks.request.get(halaman).text() + halaman_rol.content()
        lain = [x["nama"] for x in ahli if x["nama"] != sendiri]
        bocor = [n for n in lain if n in html]
        pulang = halaman_rol.locator("main a", has_text=ml["tiadaAkses"]["pulang"]).count()
        s.rekod(f"(c) {label} {nama}: panel tiada akses dengan pautan pulang; HTML tanpa jadual, lajur nombor, nama ahli lain "
                "dan tajuk e2e-",
                pulang == 1 and "<table" not in html and 'data-lajur="' not in html and AWALAN not in html and not bocor
                and halaman_rol.locator("main table").count() == 0,
                {"pulang": pulang, "jadual": "<table" in html, "e2e": AWALAN in html, "nama_bocor": bocor})
        semak_susun(s, halaman_rol, lebar, label, f"laporan ({nama}, ditolak)")
    ctx_u.close()
    ctx_s.close()


def main() -> int:
    return jalan_suite(__doc__, bersihkan, muka_biasa, semak_muka)


if __name__ == "__main__":
    sys.exit(main())

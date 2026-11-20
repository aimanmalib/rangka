"""Shared helpers of the Hadir WebKit suites that create `e2e-` sesi (hadir_sesi.py, hadir_paparan.py, hadir_daftar.py).

One place for: argument parsing, the SIGTERM cleanup, the face loop (a broken face becomes a failed check, the cleanup
still runs), the summary with the exit code, and the small helpers more than one suite needs: the database connection,
the stored kod and sesi row of an `e2e-` sesi, opening a sesi through the form, and waiting for a hydrated form.
"""

from __future__ import annotations

import argparse
import os
import re
import signal
import sqlite3
import sys
import time
from datetime import date, datetime, time as jam, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Callable
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from playwright.sync_api import Page, sync_playwright

from hadir_layout import AKAR, Semakan, baca_json


def sambung(db: Path) -> sqlite3.Connection:
    return sqlite3.connect(db, timeout=30)


# ---- the independent report oracle (hadir_laporan.py, hadir_csv.py): SQL and arithmetic written here, not taken from the
# ---- service. A sesi is final when stored `ditutup` or past its planned end.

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


def hidrat_borang(pg: Page) -> None:
    pg.wait_for_function("() => !!document.querySelector('main form') && "
                         "Object.keys(document.querySelector('main form')).some(k => k.startsWith('__react'))",
                         timeout=60_000)


# The kod is shown on the projector page, with `n` digits.
ADA_KOD_JS = "(n) => { const e = document.querySelector('[data-kod]'); return !!e && /^[0-9]+$/.test(e.textContent.trim()) && e.textContent.trim().length === n; }"


def tutup_paparan(pg: Page, h: dict) -> None:
    """The two-step close on the projector page (`h` = messages `hadir.paparan`); returns once the closed state shows."""
    pg.get_by_role("button", name=h["tutup"], exact=True).click()
    pg.get_by_text(h["tutupSoal"], exact=True).wait_for(timeout=15_000)
    pg.get_by_role("button", name=h["tutupSahkan"], exact=True).click()
    pg.wait_for_function("() => document.querySelector('[data-keadaan]').dataset.keadaan === 'ditutup'", timeout=60_000)


def kod_db(db: Path, sid: str) -> list[str]:
    with sambung(db) as c:
        return [r[0] for r in c.execute("SELECT kod FROM kod_tetingkap WHERE sesi_id = ?", (sid,))]


def baris_sesi(db: Path, sid: str) -> dict:
    with sambung(db) as c:
        r = c.execute("SELECT status, panjang_kod, saat_putaran, had_salah, saat_kunci FROM sesi_hadir WHERE id = ?",
                      (sid,)).fetchone()
    return {"status": r[0], "panjang_kod": r[1], "saat_putaran": r[2], "had_salah": r[3], "saat_kunci": r[4]}


def mengandungi_kod(teks: str, kod: str) -> bool:
    """The kod as its own run of characters (a 6-digit number inside a longer id or hash does not count)."""
    return re.search(rf"(?<![0-9A-Za-z]){re.escape(kod)}(?![0-9A-Za-z])", teks) is not None


# Every attribute value a page can turn into a request or a link: href, src, action, formaction and all data-*.
ATRIBUT_URL_JS = """() => {
  const nilai = [];
  for (const e of document.querySelectorAll('*'))
    for (const a of e.attributes)
      if (['href', 'src', 'action', 'formaction'].includes(a.name) || a.name.startsWith('data-')) nilai.push(a.value);
  return nilai;
}"""


class PerekamUrl:
    """Records the URL of every request a page makes from the moment it is created (`page.on("request")`)."""

    def __init__(self, pg: Page) -> None:
        self.url: list[str] = []
        pg.on("request", lambda r: self.url.append(r.url))

    def bil_denyut(self) -> int:
        return sum(1 for u in self.url if u.split("?")[0].endswith("/paparan/denyut"))

    def tunggu_denyut_baharu(self, pg: Page, sejak: int, tamat_ms: int) -> bool:
        """True once more than `sejak` polling requests were seen. Waits on the condition (events pumped), no fixed sleep."""
        akhir = time.monotonic() + tamat_ms / 1000
        while self.bil_denyut() <= sejak:
            if time.monotonic() > akhir:
                return False
            pg.wait_for_timeout(50)
        return True

    def kumpul(self, pg: Page) -> list[str]:
        """Request URLs so far, the page URL, and every URL-bearing or data-* attribute value now in the DOM."""
        return [*self.url, pg.url, *[v for v in pg.evaluate(ATRIBUT_URL_JS) if v]]


def buka_sesi(s: Semakan, pg: Page, lang: str, slug: str, url: str, m: dict, tajuk: str, label: str,
              tanda: str = "a") -> str | None:
    """Open a sesi through the form; returns its id when the browser lands on its projector page."""
    pg.goto(f"{url}/{lang}/o/{slug}/sesi/baharu", wait_until="networkidle", timeout=120_000)
    hidrat_borang(pg)
    pg.get_by_label(m["hadir"]["buka"]["tajukMedan"], exact=True).fill(tajuk)
    pg.get_by_role("button", name=m["hadir"]["buka"]["hantar"], exact=True).click()
    try:
        pg.wait_for_url(re.compile(r"/sesi/[^/]+/paparan$"), timeout=60_000)
        pg.wait_for_selector("h1", timeout=30_000)
    except Exception:
        pass
    padanan = re.search(r"/sesi/([^/]+)/paparan$", urlparse(pg.url).path)
    h1 = pg.locator("main h1").first.inner_text() if pg.locator("main h1").count() else ""
    s.rekod(f"({tanda}) {label} staf membuka sesi -> halaman paparan", padanan is not None and h1 == tajuk,
            {"url": urlparse(pg.url).path, "h1": h1})
    return padanan.group(1) if padanan else None


# The result region (`[data-hasil="<jenis>"]`, the aria-live status of BorangKod) against the two shell bars: the sticky top
# bar (`[data-bar-rangka]`) bottom edge, and the fixed bottom navigation (`[data-nav-rangka]`) top edge when it is fixed
# (a phone); on a side rail the bottom is innerHeight. It waits (rAF, max 5 s, no fixed sleep) until the rect is the same
# in two consecutive animation frames.
HASIL_JS = """(jenis) => new Promise(selesai => {
  const sama = (x, y) => x && y && ['top', 'bottom', 'left', 'right'].every(k => x[k] === y[k]);
  const mula = performance.now();
  let lalu = null;
  const ukur = () => {
    const e = document.querySelector(`[data-hasil="${jenis}"]`);
    const r = e ? e.getBoundingClientRect() : null;
    const stabil = sama(lalu, r);
    if (stabil || performance.now() - mula > 5000) {
      const bar = document.querySelector('[data-bar-rangka]').getBoundingClientRect();
      const nav = document.querySelector('[data-nav-rangka]');
      const tetap = !!nav && getComputedStyle(nav).position === 'fixed';
      selesai({ ada: !!r, stabil, atas: r ? r.top : 0, bawah: r ? r.bottom : 0, barBawah: bar.bottom,
                navAtas: tetap ? nav.getBoundingClientRect().top : null, tinggiTetingkap: innerHeight,
                ruangBawah: tetap ? nav.getBoundingClientRect().top : innerHeight });
      return;
    }
    lalu = r;
    requestAnimationFrame(ukur);
  };
  requestAnimationFrame(ukur);
})"""


def semak_hasil_tampak(s: Semakan, pg: Page, jenis: str, label: str) -> None:
    """(i) The whole result region lies between the bottom of the sticky header and the top of the bottom navigation."""
    u = pg.evaluate(HASIL_JS, jenis)
    ok = (u["ada"] and u["stabil"] and u["atas"] >= u["barBawah"] - 0.5 and u["bawah"] <= u["ruangBawah"] + 0.5)
    s.rekod(f"(i) {label} keputusan {jenis} kelihatan penuh antara header dan nav bawah", ok,
            {"header_bawah": round(u["barBawah"], 1),
             "nav_atas": None if u["navAtas"] is None else round(u["navAtas"], 1),
             "hasil_atas": round(u["atas"], 1), "hasil_bawah": round(u["bawah"], 1),
             "innerHeight": u["tinggiTetingkap"], "stabil": u["stabil"]})


def muka_biasa(p) -> list[tuple[str, str, dict]]:
    """The three faces both suites share: iPhone 13 (ms), 320x640 (en), 1440x900 (ms)."""
    return [
        ("iphone13-ms", "ms", dict(**p.devices["iPhone 13"])),
        ("320-en", "en", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)),
        ("1440-ms", "ms", dict(viewport={"width": 1440, "height": 900})),
    ]


def jalan_suite(
    huraian: str,
    bersih: Callable[[Path], int],
    bina_muka: Callable[[object], list[tuple[str, str, dict]]],
    semak_muka: Callable[..., None],
    tambah_arg: Callable[[argparse.ArgumentParser], None] | None = None,
) -> int:
    """Run `semak_muka(s, b, opts, label, lang, a, benih, d, run)` for every face of `bina_muka(playwright)`.

    `bersih(db)` deletes the e2e rows and returns how many sesi it removed; it runs first, at the end and on SIGTERM.
    `tambah_arg(parser)` adds the suite's own arguments.
    """
    ap = argparse.ArgumentParser(description=huraian, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default=os.environ.get("HADIR_URL", "http://localhost:3102"))
    ap.add_argument("--db", default=os.environ.get("HADIR_DB", str(AKAR / "state" / "rangka.db")))
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    if tambah_arg is not None:
        tambah_arg(ap)
    a = ap.parse_args()
    benih = baca_json(AKAR / "packages/teras/benih.json")
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    db = Path(a.db)

    def pada_sigterm(_signum, _frame) -> None:
        print(f"SIGTERM: {bersih(db)} sesi e2e dipadam", flush=True)
        sys.exit(143)

    signal.signal(signal.SIGTERM, pada_sigterm)
    s = Semakan()
    mula = time.time()
    run = int(mula)
    try:
        print(f"sesi e2e lama dipadam: {bersih(db)}", flush=True)
        with sync_playwright() as p:
            b = p.webkit.launch()
            for label, lang, opts in bina_muka(p):
                try:
                    semak_muka(s, b, opts, label, lang, a, benih, d, run)
                except Exception as e:  # a broken step is a failed check with its message, and the cleanup still runs
                    s.rekod(f"aliran {label} berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})
            b.close()
    finally:
        print(f"sesi e2e dipadam: {bersih(db)}", flush=True)
    print(f"masa {round(time.time() - mula)} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    return 1 if s.gagal else 0

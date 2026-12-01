#!/usr/bin/env python3
"""Hadir with two devices (J10): a projector on a desktop and a phone with NO cookies that opens the check-in address.

For each language (EN, BM), WebKit:
  (a) desktop 1440x900: /<lang>/masuk?demo=1 -> "Try as admin" -> a NEW demo copy; open a sesi through the form -> its
      projector view; read the check-in address (`[data-alamat]`) and the count (`[data-kiraan]`, "<x>/<y> present");
  (b) phone (iPhone 13 profile, a separate context with no cookies and its own client address): open the address ->
      the sign-in page carries the join block (`form[action="/api/demo/sertai"]`, button text from the root messages
      `demo.sertai.butang`) ABOVE the demo block, and the page does not overflow sideways;
  (c) press "Join this session" -> the phone lands on exactly `/<lang>/o/<same slug>/hadir/<same id>` (the SAME copy);
  (d) type the code shown on the projector -> the result is "berjaya";
  (e) the projector count goes from <x> to <x + 1> without a reload (same page object, no navigation).
Text comes from the message files, never from the script. It never signs in to the template organisation and never
types a password. Live demo copies expire on their own; nothing is cleaned.

Usage: python3 e2e/hadir_dua_peranti.py --hadir https://hadir-rangka.sasateguh.com
Screenshots (--gambar or $AUTOPILOT_BUKTI_DIR): dua-<lang>-<langkah>.png.
"""

from __future__ import annotations

import argparse
import os
import re
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import Page, sync_playwright

from demo_asas import AKAR, Semakan, baca_json, foto, konteks_demo, langkah, limpah, tekan_demo
from hadir_asas import ADA_KOD_JS, buka_sesi, hidrat_borang

LANG = ("en", "ms")
BORANG_SERTAI = 'form[action="/api/demo/sertai"]'
KIRAAN_JS = "() => (document.querySelector('[data-kiraan]')?.textContent ?? '').trim()"


def mesej_akar(lang: str, kunci: str) -> str | None:
    nilai = baca_json(AKAR / f"packages/teras/mesej/{lang}.json")
    for b in kunci.split("."):
        nilai = nilai.get(b) if isinstance(nilai, dict) else None
    return nilai if isinstance(nilai, str) else None


def kiraan(teks: str) -> tuple[int, int] | None:
    n = re.findall(r"\d+", teks)
    return (int(n[0]), int(n[1])) if len(n) >= 2 else None


def kedudukan(pg: Page) -> dict:
    return pg.evaluate("""() => {
      const y = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; };
      return {sertai: y('form[action="/api/demo/sertai"]'), demo: y('[data-rangka=demo]:not([data-demo-sertai])'), emel: y('input[type=email]')};
    }""")


def satu_bahasa(s: Semakan, b, p, a, lang: str, d: Path | None) -> None:
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    butang_teks = mesej_akar(lang, "demo.sertai.butang")
    ctx_d, _ = konteks_demo(b, {"viewport": {"width": 1440, "height": 900}}, f"projektor-{lang}")
    # The phone's language decides the locale the app picks for the QR address (no cookie yet).
    ctx_t, _ = konteks_demo(b, {**p.devices["iPhone 13"], "locale": "ms-MY" if lang == "ms" else "en-US"}, f"telefon-{lang}")
    try:
        # (a) projector
        pj = ctx_d.new_page()
        pj.goto(f"{a.hadir}/{lang}/masuk?demo=1", wait_until="networkidle", timeout=120_000)
        slug, saat = tekan_demo(pj, lang, "admin", a.bajet_s)
        sid = buka_sesi(s, pj, lang, slug, a.hadir, m, f"Dua peranti {lang} {time.strftime('%H%M%S')}", f"1440 {lang}")
        if sid is None:
            return
        pj.wait_for_selector("[data-alamat]", timeout=60_000)
        alamat = pj.locator("[data-alamat]").first.inner_text().strip()
        pj.wait_for_function(ADA_KOD_JS, arg=a.kod_digit, timeout=60_000)
        awal = kiraan(pj.evaluate(KIRAAN_JS))
        # The QR address has no locale (`/o/<slug>/hadir/<id>`); the app adds the visitor's locale on the way in.
        laluan_qr = f"/o/{slug}/hadir/{sid}"
        laluan = f"/{lang}{laluan_qr}"
        s.rekod(f"{lang} (a) projektor salinan baharu: alamat + kiraan", urlparse(alamat).path == laluan_qr and awal is not None,
                {"slug_awalan": slug[:5], "saat_demo": saat, "alamat_laluan_sama": urlparse(alamat).path == laluan_qr,
                 "kiraan": pj.evaluate(KIRAAN_JS)})
        foto(pj, d, f"dua-{lang}-projektor-awal")
        url_pj = pj.url

        # (b) phone with no cookies opens the address
        tp = ctx_t.new_page()
        tp.goto(f"{a.hadir}{urlparse(alamat).path}", wait_until="networkidle", timeout=120_000)
        k = kedudukan(tp)
        sw, cw = limpah(tp)
        sertai = tp.locator(BORANG_SERTAI).get_by_role("button", name=butang_teks or "", exact=True)
        ada = butang_teks is not None and sertai.count() == 1
        s.rekod(f"{lang} (b) telefon tanpa kuki: blok Sertai di atas blok demo, tiada limpahan",
                ada and k["sertai"] is not None and (k["demo"] is None or k["sertai"] < k["demo"]) and sw <= cw,
                {"url": urlparse(tp.url).path, "ke": "ke=" in urlparse(tp.url).query, "butang": butang_teks, "bil_butang": sertai.count(), **k, "limpah": [sw, cw]})
        foto(tp, d, f"dua-{lang}-telefon-masuk")
        if not ada:
            return

        # (c) join -> the same copy and sesi
        sertai.click()
        try:
            tp.wait_for_url(re.compile(rf"{re.escape(laluan)}$"), timeout=a.bajet_s * 1000)
        except Exception:
            pass
        s.rekod(f"{lang} (c) Sertai -> halaman daftar sesi yang SAMA", urlparse(tp.url).path == laluan,
                {"sama": urlparse(tp.url).path == laluan, "laluan_akhir": urlparse(tp.url).path.replace(slug, "<slug>")})
        if urlparse(tp.url).path != laluan:
            foto(tp, d, f"dua-{lang}-telefon-salah")
            return
        tp.wait_for_selector("main form input", timeout=60_000)
        hidrat_borang(tp)

        # (d) type the code from the projector (read just before typing: it rotates)
        pj.wait_for_function(ADA_KOD_JS, arg=a.kod_digit, timeout=60_000)
        kod = pj.locator("[data-kod]").first.inner_text().strip()
        tp.locator("main form input").fill(kod)
        tp.locator("main form button[type=submit]").click()
        try:
            tp.wait_for_selector('[data-hasil="berjaya"]', timeout=30_000)
            berjaya = True
        except Exception:
            berjaya = False
        hasil = tp.locator("[data-hasil]").first.get_attribute("data-hasil") if tp.locator("[data-hasil]").count() else None
        s.rekod(f"{lang} (d) telefon taip kod projektor -> berjaya", berjaya, {"hasil": hasil, "digit": len(kod)})
        foto(tp, d, f"dua-{lang}-telefon-hasil")

        # (e) the projector count moves by one without a reload
        sasar = None if awal is None else awal[0] + 1
        try:
            pj.wait_for_function(f"() => {{ const n = ({KIRAAN_JS})().match(/\\d+/g); return n && Number(n[0]) === {sasar}; }}",
                                 timeout=60_000)
        except Exception:
            pass
        akhir = kiraan(pj.evaluate(KIRAAN_JS))
        s.rekod(f"{lang} (e) projektor {awal and awal[0]}/{awal and awal[1]} -> {sasar}/{awal and awal[1]} tanpa muat semula",
                akhir is not None and awal is not None and akhir == (awal[0] + 1, awal[1]) and pj.url == url_pj,
                {"awal": awal, "akhir": akhir, "url_sama": pj.url == url_pj})
        foto(pj, d, f"dua-{lang}-projektor-akhir")
    finally:
        ctx_t.close()
        ctx_d.close()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--hadir", default=os.environ.get("HADIR_URL", "http://localhost:3102"))
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    ap.add_argument("--bajet-s", type=float, default=60.0)
    ap.add_argument("--kod-digit", type=int, default=6, help="expected length of the projector code (Hadir settings)")
    ap.add_argument("--lang", choices=LANG, action="append", help="run one language only (repeatable)")
    a = ap.parse_args()
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    s = Semakan()
    mula = time.time()
    print(f"hadir {a.hadir}", flush=True)
    with sync_playwright() as p:
        b = p.webkit.launch()
        try:
            for lang in a.lang or LANG:
                langkah(s, f"{lang} dua peranti", lambda: satu_bahasa(s, b, p, a, lang, d))
        finally:
            b.close()
    print(f"masa {round(time.time() - mula)} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    rc = 1 if s.gagal or s.n == 0 else 0
    print(f"rc={rc}", flush=True)
    return rc


if __name__ == "__main__":
    sys.exit(main())

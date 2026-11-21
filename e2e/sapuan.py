#!/usr/bin/env python3
"""WebKit quality sweep of the three LIVE hosts (task P13-1): laman, Tempah and Hadir, with demo mode, no passwords.

One app per run (--app), three faces (iPhone 13, 320x640 is_mobile+has_touch, 1440x900) and both languages. Sign-in is the
demo buttons only: the start limit is per address and per app, so each button of the app is pressed AT MOST ONCE, on the
iPhone 13 face and the first language; the storage_state of that context is reused (new context per face) for every other
face and language. The organisation slug is read from the URL after the start. Each check is one printed LULUS/GAGAL line
with its measurements; the last line is "sapuan <app>: <passed>/<total>"; exit code 1 when a check fails.
  (J) 10-second path, iPhone 13, first language: admin button -> organisation home heading visible, <= 10 s (seconds printed).
      Hadir: the staf button, pressed from the admin session, must land in the SAME tenant. Laman: "/<lang>" links to the Tempah
      and Hadir hosts and those links answer 200 after redirects (HEAD, else GET).
  (L) per screen, face and language: no horizontal overflow (top and bottom of the scroll), no fixed/sticky box that is on
      screen overlaps another one, HTTP status of the navigation < 400.
  (M) phones, after scrolling to the bottom: every menu of the top bar (account menu; a language toggle or a mobile menu would
      count too if it opens a panel) opens a visible panel inside the viewport, with no overflow while open, and Escape (or
      the same button) closes it.
  (F) invalid form: the sign-in form submitted empty; Tempah settings and Hadir settings with their first number field
      cleared; Hadir "open a sesi" submitted empty. An error is shown, the first invalid field lies fully between the sticky top
      bar and the fixed bottom bar (WebKit ignores scroll-margin), and nothing is saved (reload shows the old value; no sign-in
      request for the sign-in form).
  (K) "/<lang>/o/tiada-org-ini" (signed in; Tempah, Hadir) and "/<lang>/tiada-laman-ini" answer 404 with the not-found heading.
  (C) iPhone 13, every screen: no "crash" event while scrolling to the bottom in steps and waiting --tunggu-ms, the document is
      not blank, and one evaluate() still answers.
  (T) the run took less than 8 minutes.
Screens. laman: "", /komponen, /masuk. tempah: org "", /saya, /kelulusan, /laporan, /tetapan and the print page of the first
sumber linked from /tetapan. hadir: org "", /saya, /laporan, /tetapan, /sesi/baharu, the first sesi detail linked from the org
home and its projector page when linked; as the staf button: org "" and /saya. Labels come from the mesej files, buttons from
packages/aplikasi/demo.lalai.json. Waits are on events (heading visible, hydration marker, networkidle with a cap) except
the crash wait. The demo tenant expires by itself and the nightly reset deletes it: no database is touched.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/sapuan.py --app laman|tempah|hadir [--url ...] [--lang ms|en|both]
      [--tunggu-ms 6000] [--gambar DIR]
Screenshots (--gambar or $AUTOPILOT_BUKTI_DIR, else none): sapuan-<app>-<face>-<lang>-<screen>.png (+ "-menu" with a menu open).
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
from playwright.sync_api import TimeoutError as TamatMasa

from demo_asas import foto, langkah, limpah, tekan_demo, tetapan_demo_app
from hadir_layout import AKAR, Semakan, baca_json
from sapuan_js import (BORANG_JS, DUA_BINGKAI_JS, HREF_JS, PANEL_JS, PANEL_TAMPAK_JS, PANEL_TUTUP_JS, SEDIA_JS, SKROL_JS,
                       TEKS_JS, UKUR_JS)

URL = {"laman": "https://rangka.sasateguh.com", "tempah": "https://tempah-rangka.sasateguh.com",
       "hadir": "https://hadir-rangka.sasateguh.com"}
BAJET_MULA_S = 10.0
BAJET_LARIAN_S = 480
ORG = {
    "tempah": [("utama", ""), ("saya", "/saya"), ("kelulusan", "/kelulusan"), ("laporan", "/laporan"), ("tetapan", "/tetapan")],
    "hadir": [("utama", ""), ("saya", "/saya"), ("laporan", "/laporan"), ("tetapan", "/tetapan"), ("sesi-baharu", "/sesi/baharu")],
}
STAF = [("guru-utama", ""), ("guru-saya", "/saya")]
LAMAN = [("utama", ""), ("komponen", "/komponen"), ("masuk", "/masuk")]
MASUK = ("masuk", "/masuk", False, None, 'form[data-rangka="masuk"] button[type=submit]')
# Forms of F: (screen, path, under /o/<slug>, selector of the number field to clear or None, selector of the submit button).
BORANG = {
    "laman": [MASUK],
    "tempah": [MASUK, ("tetapan", "/tetapan", True, "main form input[type=text][inputmode=numeric]",
                       "main form button[type=submit]")],
    "hadir": [MASUK, ("sesi-baharu", "/sesi/baharu", True, None, "main form button[type=submit]"),
              ("tetapan", "/tetapan", True, "form[data-borang-tetapan] input[name][type=text]",
               "form[data-borang-tetapan] button[type=submit]")],
}
MENU = "header details > summary, header button[aria-haspopup], header button[aria-expanded]"
ditulis: list[str] = []


def muka_senarai(p) -> list[tuple[str, dict, bool]]:
    return [("iphone13", dict(**p.devices["iPhone 13"]), True),
            ("320", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True), True),
            ("1440", dict(viewport={"width": 1440, "height": 900}), False)]


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        foto(pg, d, nama)
        ditulis.append(f"{d / nama}.png")


def sedia(pg: Page) -> bool:
    """Wait by event: the heading is visible and hydrated, then the network is quiet (cap 3 s). True when hydrated."""
    pg.locator("h1").first.wait_for(state="visible", timeout=30_000)
    try:
        pg.wait_for_function(SEDIA_JS, timeout=15_000)
        hidrat = True
    except TamatMasa:
        hidrat = False
    try:
        pg.wait_for_load_state("networkidle", timeout=3_000)
    except TamatMasa:
        pass  # a polling page (projector) is never idle for long
    return hidrat


def laluan(app: str, lang: str, slug: str | None, sfx: str, org: bool) -> str:
    return f"/{lang}/o/{slug}{sfx}" if org else f"/{lang}{sfx}"


def tajuk_tiada(app: str, lang: str) -> str:
    return baca_json(AKAR / f"apps/{app}/mesej/{lang}.json")["tiada"]["tajuk"]


# ---- (J) ----------------------------------------------------------------------------------------------------------------

def mula_demo(s: Semakan, b, opts: dict, a, lang: str, peranan: str, state: dict | None, d: Path | None):
    """Press the demo button of `peranan` once (a real form POST). Returns (storage_state, slug)."""
    demo = tetapan_demo_app(a.app)
    kunci = next(x["kunci"] for x in demo["butang"] if x["peranan"] == peranan)
    ctx = b.new_context(**opts, **({"storage_state": state} if state else {}))
    try:
        pg = ctx.new_page()
        pg.goto(f"{a.url}/{lang}/masuk?demo=1", wait_until="domcontentloaded", timeout=60_000)
        slug, saat_url = tekan_demo(pg, lang, kunci, 30.0)
        t0 = time.monotonic()
        pg.locator("main h1").first.wait_for(state="visible", timeout=30_000)
        jumlah = round(saat_url + time.monotonic() - t0, 2)
        gambar(pg, d, f"sapuan-{a.app}-iphone13-{lang}-j-{kunci}")
        s.rekod(f"(J) {a.app} iphone13-{lang} butang {kunci} ({peranan}) -> tajuk rumah organisasi <= {BAJET_MULA_S:g} s",
                jumlah <= BAJET_MULA_S and slug.startswith(demo["awalanSlug"]),
                {"saat": jumlah, "sampaiUrl": saat_url, "slug": slug, "bajetS": BAJET_MULA_S})
        return ctx.storage_state(), slug
    finally:
        ctx.close()


def semak_j_laman(s: Semakan, b, opts: dict, a, lang: str) -> None:
    ctx = b.new_context(**opts)
    try:
        pg = ctx.new_page()
        t0 = time.monotonic()
        resp = pg.goto(f"{a.url}/{lang}", wait_until="domcontentloaded", timeout=60_000)
        sedia(pg)
        saat = round(time.monotonic() - t0, 2)
        hrefs = pg.eval_on_selector_all("a[href]", HREF_JS)
        for nama, url in (("tempah", a.url_tempah), ("hadir", a.url_hadir)):
            padan = [h for h in hrefs if urlparse(h).netloc == urlparse(url).netloc]
            status = None
            if padan:
                status = ctx.request.head(padan[0]).status
                if status != 200:
                    status = ctx.request.get(padan[0]).status
            s.rekod(f"(J) laman iphone13-{lang} pautan ke {nama}: hos {urlparse(url).netloc}, jawapan 200",
                    bool(padan) and status == 200 and (resp.status if resp else 0) < 400 and saat <= BAJET_MULA_S,
                    {"pautan": padan[:2], "status": status, "halamanSaat": saat})
    finally:
        ctx.close()


# ---- (L) (M) (C) per screen --------------------------------------------------------------------------------------------

def semak_menu(s: Semakan, pg: Page, tag: str, nama: str, d: Path | None, fn: str) -> None:
    menu = pg.locator(MENU)
    hasil, lulus = [], True
    for i in range(menu.count()):
        k = menu.nth(i)
        id_menu = k.get_attribute("data-ujian") or k.get_attribute("aria-label") or f"menu{i}"
        k.tap()
        h = k.element_handle()
        try:
            pg.wait_for_function(PANEL_TAMPAK_JS, arg=h, timeout=5_000)
        except TamatMasa:
            pass
        g = pg.evaluate(PANEL_JS, h)
        buka = bool(g["tampak"] and g["kiri"] >= 0 and g["kanan"] <= g["vw"] and g["atas"] >= 0 and g["bawah"] <= g["vh"]
                    and g["sw"] <= g["cw"])
        gambar(pg, d, f"{fn}-menu")
        pg.keyboard.press("Escape")
        tutup = "escape"
        try:
            pg.wait_for_function(PANEL_TUTUP_JS, arg=h, timeout=2_000)
        except TamatMasa:
            k.tap()
            tutup = "butang"
            try:
                pg.wait_for_function(PANEL_TUTUP_JS, arg=h, timeout=2_000)
            except TamatMasa:
                tutup = "gagal"
        lulus = lulus and buka and tutup != "gagal"
        hasil.append({"menu": id_menu, "kiri": g.get("kiri"), "kanan": g.get("kanan"), "bawah": g.get("bawah"),
                      "vw": g["vw"], "vh": g["vh"], "sw": g["sw"], "cw": g["cw"], "dalamViewport": buka, "ditutupDengan": tutup})
    s.rekod(f"(M) {tag} {nama} menu selepas skrol, buka dan tutup", lulus, {"bilMenu": len(hasil), "menu": hasil})


def skrin_muka(s: Semakan, ctx, a, face: str, telefon: bool, lang: str, nama: str, url: str, d: Path | None) -> None:
    tag = f"{a.app} {face}-{lang}"
    fn = f"sapuan-{a.app}-{face}-{lang}-{nama}"
    pg = ctx.new_page()
    retak: list[int] = []
    pg.on("crash", lambda *_: retak.append(1))
    try:
        resp = pg.goto(url, wait_until="domcontentloaded", timeout=60_000)
        status = resp.status if resp else None
        hidrat = sedia(pg)
        gambar(pg, d, fn)
        atas = pg.evaluate(UKUR_JS)
        langkah_skrol = pg.evaluate(SKROL_JS)
        bawah = pg.evaluate(UKUR_JS)
        s.rekod(f"(L) {tag} {nama} tanpa limpahan, tiada kotak tetap bertindih, status < 400",
                status is not None and status < 400 and atas["sw"] <= atas["cw"] and bawah["sw"] <= bawah["cw"]
                and not atas["bertindih"] and not bawah["bertindih"],
                {"status": status, "hidrat": hidrat, "swAtas": atas["sw"], "cwAtas": atas["cw"], "swBawah": bawah["sw"],
                 "cwBawah": bawah["cw"], "bertindih": atas["bertindih"] + bawah["bertindih"],
                 "kotakTetap": sorted(set(atas["tetap"] + bawah["tetap"])), "skrol": langkah_skrol})
        if telefon:
            semak_menu(s, pg, tag, nama, d, fn)
        if face == "iphone13":
            pg.wait_for_timeout(a.tunggu_ms)
            try:
                panjang, hidup = pg.evaluate(TEKS_JS), pg.evaluate("1 + 1") == 2
                ralat = None
            except Exception as e:  # a crashed page cannot answer
                panjang, hidup, ralat = 0, False, type(e).__name__
            s.rekod(f"(C) {tag} {nama} tiada ranap, dokumen tidak kosong, evaluate menjawab",
                    not retak and panjang > 0 and hidup,
                    {"peristiwaCrash": len(retak), "panjangTeks": panjang, "evaluate": hidup, "ralat": ralat,
                     "tungguMs": a.tunggu_ms})
    except Exception as e:
        s.rekod(f"skrin {tag} {nama} berhenti: {type(e).__name__}", False, {"ralat": str(e)[:300], "crash": len(retak)})
    finally:
        try:
            pg.close()
        except Exception:
            pass


# ---- (F) ----------------------------------------------------------------------------------------------------------------

def semak_borang(s: Semakan, ctx, a, face: str, lang: str, slug: str | None, borang: tuple, d: Path | None) -> None:
    nama, sfx, org, medan, hantar = borang
    tag = f"{a.app} {face}-{lang}"
    url = a.url + laluan(a.app, lang, slug, sfx, org)
    pg = ctx.new_page()
    masuk_post: list[str] = []
    pg.on("request", lambda r: masuk_post.append(r.url) if r.method == "POST" and "/api/auth/sign-in" in r.url else None)
    try:
        pg.goto(url, wait_until="domcontentloaded", timeout=60_000)
        sedia(pg)
        awal = None
        if medan is not None:
            awal = pg.locator(medan).first.input_value()
            pg.locator(medan).first.fill("")
        pg.locator(hantar).first.click()
        try:
            pg.wait_for_selector('[aria-invalid="true"]', state="visible", timeout=20_000)
        except TamatMasa:
            pass
        pg.evaluate(DUA_BINGKAI_JS)
        pg.evaluate(DUA_BINGKAI_JS)
        g = pg.evaluate(BORANG_JS)
        dalam = bool(g["ada"] and g["atas"] >= g["jalurAtas"] - 0.5 and g["bawah"] <= g["jalurBawah"] + 0.5)
        # The label must clear the sticky bar; the error text must end above the bottom edge when the field fits in the band.
        if g["ada"] and g["labelAtas"] is not None:
            dalam = dalam and g["labelAtas"] >= g["jalurAtas"] - 0.5
        if g["ada"] and g["ralatBawah"] is not None:
            tinggi_medan = g["ralatBawah"] - (g["labelAtas"] if g["labelAtas"] is not None else g["atas"])
            if tinggi_medan <= g["tinggiLihat"]:
                dalam = dalam and g["ralatBawah"] <= g["jalurBawah"] + 0.5
        gambar(pg, d, f"sapuan-{a.app}-{face}-{lang}-borang-{nama}")
        pg.reload(wait_until="domcontentloaded", timeout=60_000)
        sedia(pg)
        kini = pg.locator(medan).first.input_value() if medan is not None else None
        tersimpan = (kini != awal) if medan is not None else bool(masuk_post)
        s.rekod(f"(F) {tag} borang {nama} tidak sah: ralat, medan di antara bar atas dan bar bawah, tiada yang disimpan",
                bool(g["ralat"]) and dalam and not tersimpan and g["sw"] <= g["cw"],
                {**{k: (round(v, 1) if isinstance(v, float) else v) for k, v in g.items()}, "nilaiAwal": awal,
                 "selepasMuatSemula": kini, "permintaanMasuk": len(masuk_post)})
    except Exception as e:
        s.rekod(f"(F) {tag} borang {nama} berhenti: {type(e).__name__}", False, {"ralat": str(e)[:300]})
    finally:
        pg.close()


# ---- (K) ----------------------------------------------------------------------------------------------------------------

def semak_k(s: Semakan, ctx, a, lang: str, slug: str | None, d: Path | None) -> None:
    sasaran = [("laman", f"/{lang}/tiada-laman-ini")]
    if a.app != "laman":
        sasaran.insert(0, ("organisasi", f"/{lang}/o/tiada-org-ini"))
    jangka = tajuk_tiada(a.app, lang)
    for nama, sfx in sasaran:
        pg = ctx.new_page()
        try:
            resp = pg.goto(a.url + sfx, wait_until="domcontentloaded", timeout=60_000)
            sedia(pg)
            h1 = pg.locator("h1").first.inner_text()
            sw, cw = limpah(pg)
            gambar(pg, d, f"sapuan-{a.app}-iphone13-{lang}-404-{nama}")
            s.rekod(f"(K) {a.app} iphone13-{lang} {nama} tiada: 404 dan tajuk tidak dijumpai",
                    (resp.status if resp else None) == 404 and h1 == jangka and sw <= cw,
                    {"status": resp.status if resp else None, "h1": h1, "dijangka": jangka, "sw": sw, "cw": cw})
        except Exception as e:
            s.rekod(f"(K) {a.app} iphone13-{lang} {nama} berhenti: {type(e).__name__}", False, {"ralat": str(e)[:300]})
        finally:
            pg.close()


# ---- discovery and run --------------------------------------------------------------------------------------------------

def cari_pautan(pg: Page, url: str) -> list[str]:
    pg.goto(url, wait_until="domcontentloaded", timeout=60_000)
    sedia(pg)
    return [urlparse(h).path for h in pg.eval_on_selector_all("main a[href]", HREF_JS)]


def cari_dinamik(s: Semakan, b, opts: dict, a, state: dict, lang: str, slug: str) -> list[tuple[str, str]]:
    """Screens that are only known from a link: the print page (Tempah), the sesi detail and its projector page (Hadir)."""
    awalan = f"/{lang}/o/{slug}"
    ctx = b.new_context(**opts, storage_state=state)
    try:
        pg = ctx.new_page()
        if a.app == "tempah":
            semua = cari_pautan(pg, f"{a.url}{awalan}/tetapan")
            cetak = next((p for p in semua if re.fullmatch(re.escape(awalan) + r"/sumber/[^/]+/cetak", p)), None)
            if cetak is None:
                s.rekod("(L) tempah cetak: tiada pautan sumber di /tetapan", False, {"pautan": len(semua)})
                return []
            return [("cetak", cetak[len(awalan):])]
        semua = cari_pautan(pg, f"{a.url}{awalan}")
        pola = re.escape(awalan) + r"/sesi/(?!baharu(?:/|$))([^/]+)"
        butir = next((p for p in semua if re.fullmatch(pola, p)), None)
        paparan = next((p for p in semua if re.fullmatch(pola + "/paparan", p)), None)
        if butir is None and paparan is not None:
            butir = paparan[: -len("/paparan")]
        if butir is not None and paparan is None:
            paparan = next((p for p in cari_pautan(pg, f"{a.url}{butir}") if p == f"{butir}/paparan"), None)
        if butir is None:
            s.rekod("(L) hadir butiran sesi: tiada pautan di rumah organisasi", False, {"pautan": len(semua)})
            return []
        print(f"paparan dipautkan: {'ya' if paparan else 'tidak'}", flush=True)
        return [("sesi", butir[len(awalan):])] + ([("paparan", paparan[len(awalan):])] if paparan else [])
    finally:
        ctx.close()


def jalan(s: Semakan, b, p, a, d: Path | None) -> None:
    bahasa = ["ms", "en"] if a.lang == "both" else [a.lang]
    muka = muka_senarai(p)
    ip13 = muka[0][1]
    akaun: list[tuple[str, dict | None, str | None, list[tuple[str, str]]]] = []  # (nama, state, slug, screens)
    if a.app == "laman":
        langkah(s, "J laman", lambda: semak_j_laman(s, b, ip13, a, bahasa[0]))
        akaun.append(("", None, None, LAMAN))
    else:
        mula = langkah(s, "J admin", lambda: mula_demo(s, b, ip13, a, bahasa[0], "pentadbir", None, d))
        if mula is None:
            return
        state, slug = mula
        din = langkah(s, "cari skrin", lambda: cari_dinamik(s, b, ip13, a, state, bahasa[0], slug)) or []
        akaun.append(("admin", state, slug, ORG[a.app] + din))
        if a.app == "hadir":
            staf = langkah(s, "J staf", lambda: mula_demo(s, b, ip13, a, bahasa[0], "staf", state, d))
            if staf is not None:
                s.rekod("(J) hadir staf: butang kedua dari sesi admin sama -> tenan sama",
                        staf[1] == slug, {"admin": slug, "staf": staf[1]})
                akaun.append(("staf", staf[0], staf[1], STAF))
    for face, opts, telefon in muka:
        for nama_akaun, state, slug, skrin in akaun:
            ctx = b.new_context(**opts, **({"storage_state": state} if state else {}))
            try:
                for lang in bahasa:
                    for nama, sfx in skrin:
                        url = a.url + laluan(a.app, lang, slug, sfx, a.app != "laman")
                        skrin_muka(s, ctx, a, face, telefon, lang, nama, url, d)
                    if nama_akaun in ("", "admin"):
                        for borang in BORANG[a.app]:
                            semak_borang(s, ctx, a, face, lang, slug, borang, d)
                    if face == "iphone13" and nama_akaun in ("", "admin"):
                        semak_k(s, ctx, a, lang, slug, d)
            finally:
                ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--app", required=True, choices=sorted(URL))
    ap.add_argument("--url", default=None)
    ap.add_argument("--url-tempah", default=URL["tempah"], help="Tempah host that laman must link to (laman run only)")
    ap.add_argument("--url-hadir", default=URL["hadir"], help="Hadir host that laman must link to (laman run only)")
    ap.add_argument("--lang", default="both", choices=["ms", "en", "both"])
    ap.add_argument("--tunggu-ms", type=int, default=6000, help="crash wait after the last scroll (iPhone 13)")
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    a = ap.parse_args()
    a.url = (a.url or URL[a.app]).rstrip("/")
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    s = Semakan()
    mula = time.time()
    print(f"url {a.url} · app {a.app} · bahasa {a.lang}", flush=True)
    with sync_playwright() as p:
        b = p.webkit.launch()
        try:
            jalan(s, b, p, a, d)
        except Exception as e:
            s.rekod(f"sapuan berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})
        finally:
            b.close()
    saat = round(time.time() - mula)
    s.rekod(f"(T) larian siap dalam {BAJET_LARIAN_S} s", saat < BAJET_LARIAN_S, {"saat": saat})
    print(f"masa {saat} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    if ditulis:
        print(f"gambar ditulis: {len(ditulis)} dalam {d}", flush=True)
    print(f"sapuan {a.app}: {s.n - len(s.gagal)}/{s.n}", flush=True)
    return 1 if s.gagal else 0


if __name__ == "__main__":
    sys.exit(main())

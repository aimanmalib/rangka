#!/usr/bin/env python3
"""Refusals of the 10-second demo (demo spec task 18, R3 R5 R6, D7 D8) — WebKit, Tempah and Hadir.

Every check runs in a context made by `konteks_demo` (its own random 198.51.100.x address, printed), except (e), which
uses ONE fixed address for all its contexts. Each check is printed as LULUS/GAGAL with measurements and its seconds:
  (a) D7: `POST <app>/api/auth/sign-up/email` (JSON body, random `e2e-...@contoh.invalid` e-mail, long password, the app's own
      Origin) answers 403 with `{"ralat": "ralat.demo.daftarTutup"}` and `pengguna` holds no row with that e-mail (read-only
      DB); in Tempah a seeded account (packages/teras/benih.json) still signs in: `POST /api/auth/sign-in/email` answers 200;
  (b) `GET <app>/api/demo/mula` answers 405 and the set of demo tenants is unchanged;
  (c) `POST <app>/api/demo/mula` (`butang` = the first configured button, `lokal=ms`) with `Origin: https://contoh.invalid`
      answers 403, and with neither Origin nor Referer answers 403 (no redirect followed); the tenant set is unchanged;
  (d) Tempah, iPhone 13, ms: a double click on the teacher button sends exactly ONE POST to /api/demo/mula, ends on the org
      home (/ms/o/<awalanSlug>...), and after 2 s more exactly one new tenant exists;
  (e) D8, Tempah, 320x640, en, one fixed address: N presses through the real form in ONE context (every press reaches the org
      home, the same slug: the first creates a tenant, the others reuse it), then the (N+1)th press from a NEW context with
      the SAME address ends on /en/masuk?demo=had&minit=<k> (1 <= k <= M), the page shows `ralat.demo.had` (en) with
      {minit} = k, and the tenant set is unchanged; a context with ANOTHER address still starts a tenant;
  (f) 320x640, /ms/masuk?demo=1 and /en/masuk?demo=1 of both apps show every configured demo button, scrollWidth <= clientWidth.
N and M are `had.permulaan` and `had.tetingkapMinit` of the loaded settings (packages/aplikasi/demo.lalai.json, overridden by
`tetapan.tetapanDemo` of the app's konfig.json); texts come from packages/teras/mesej; nothing is typed here.
Cleanup: `pnpm demo:set-semula` on the same database at the end and on SIGTERM (it also clears `demo_had`).
Screenshots (--gambar or $AUTOPILOT_BUKTI_DIR): demo-tolak-e-had.png, demo-tolak-f-<app>.png.

Usage (both dev servers must run with RANGKA_DEMO_RAHSIA of at least 32 characters on the same database):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/demo_tolak.py --db <db> [--url http://localhost:3106] [--url-hadir http://localhost:3102]
URLs also from TEMPAH_URL and HADIR_URL, database from RANGKA_DB. Exit 2 when the database has no `demo_organisasi` table.
A product fault found by a check is reported as a failed check; nothing in apps/ or packages/ is changed by this script.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import secrets
import sys
import time
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from demo_asas import (Semakan, alamat_rawak, asal_url, cari_butang, foto, id_tenan, jalan_demo, konteks_demo, langkah,
                       limpah, mesej_teras, tanya_ro, tekan_demo, tenan_baharu, tetapan_demo_app)
from hadir_layout import data_demo
from hos_lokal import pastikan_lokal

TELEFON_320 = dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)
ASING = "https://contoh.invalid"


def aplikasi_url(a: argparse.Namespace) -> list[tuple[str, str]]:
    return [("tempah", a.url), ("hadir", a.url_hadir)]


def badan_json(res) -> dict:
    try:
        nilai = json.loads(res.text())
    except ValueError:
        return {}
    return nilai if isinstance(nilai, dict) else {}


def saat(mula: float) -> float:
    return round(time.monotonic() - mula, 2)


def semak_a(s: Semakan, b, a, nama: str, url: str) -> None:
    mula = time.monotonic()
    ctx, _ip = konteks_demo(b, {}, f"a-{nama}")
    try:
        emel = f"e2e-{secrets.token_hex(6)}@contoh.invalid"
        res = ctx.request.post(f"{url}/api/auth/sign-up/email", headers={"Origin": asal_url(url)}, max_redirects=0,
                               data={"name": "E2E Tolak", "email": emel, "password": secrets.token_urlsafe(40)})
        ralat = badan_json(res).get("ralat")
        baris = tanya_ro(a.db, "SELECT count(*) FROM pengguna WHERE email = ?", emel)[0][0]
        s.rekod(f"(a) {nama} daftar awam: 403, ralat.demo.daftarTutup, tiada baris pengguna (D7)",
                res.status == 403 and ralat == "ralat.demo.daftarTutup" and baris == 0,
                {"status": res.status, "ralat": ralat, "baris_pengguna": baris, "saat": saat(mula)})
        if nama != "tempah":
            return
        pastikan_lokal(url)  # the seed password is for local dev servers only (J9a)
        akaun = data_demo()
        mula = time.monotonic()
        masuk = ctx.request.post(f"{url}/api/auth/sign-in/email", headers={"Origin": asal_url(url)}, max_redirects=0,
                                 data={"email": akaun["ahli"], "password": akaun["kata"]})
        s.rekod("(a) tempah akaun benih masih boleh masuk (POST sign-in/email)", masuk.status == 200,
                {"status": masuk.status, "saat": saat(mula)})
    finally:
        ctx.close()


def semak_b(s: Semakan, b, a, nama: str, url: str) -> None:
    mula = time.monotonic()
    ctx, _ip = konteks_demo(b, {}, f"b-{nama}")
    try:
        sebelum = id_tenan(a.db)
        res = ctx.request.get(f"{url}/api/demo/mula", max_redirects=0)
        selepas = id_tenan(a.db)
        s.rekod(f"(b) {nama} GET /api/demo/mula: 405, set tenan tidak berubah", res.status == 405 and selepas == sebelum,
                {"status": res.status, "tenan_sebelum": len(sebelum), "tenan_selepas": len(selepas), "saat": saat(mula)})
    finally:
        ctx.close()


def semak_c(s: Semakan, b, a, nama: str, url: str) -> None:
    mula = time.monotonic()
    ctx, _ip = konteks_demo(b, {}, f"c-{nama}")
    try:
        butang = tetapan_demo_app(nama)["butang"][0]["kunci"]
        sebelum = id_tenan(a.db)
        borang = {"butang": butang, "lokal": "ms"}
        asing = ctx.request.post(f"{url}/api/demo/mula", form=borang, headers={"Origin": ASING}, max_redirects=0)
        tanpa = ctx.request.post(f"{url}/api/demo/mula", form=borang, max_redirects=0)
        selepas = id_tenan(a.db)
        s.rekod(f"(c) {nama} POST dengan Origin asing dan tanpa Origin/Referer: 403, tiada tenan dicipta",
                asing.status == 403 and tanpa.status == 403 and selepas == sebelum,
                {"butang": butang, "status_asing": asing.status, "status_tanpa": tanpa.status,
                 "tenan_sebelum": len(sebelum), "tenan_selepas": len(selepas), "saat": saat(mula)})
    finally:
        ctx.close()


def semak_d(s: Semakan, b, p, a) -> None:
    mula = time.monotonic()
    ctx, _ip = konteks_demo(b, dict(**p.devices["iPhone 13"]), "d-tempah")
    try:
        awalan = tetapan_demo_app("tempah")["awalanSlug"]
        pg = ctx.new_page()
        pos: list[str] = []
        pg.on("request", lambda r: pos.append(r.url) if r.method == "POST" and urlparse(r.url).path == "/api/demo/mula" else None)
        sebelum = id_tenan(a.db)
        pg.goto(f"{a.url}/ms/masuk?demo=1", wait_until="networkidle", timeout=120_000)
        butang, _teks = cari_butang(pg, "ms", "guru")
        butang.wait_for(timeout=15_000)
        butang.dblclick(no_wait_after=True)
        pg.wait_for_url(re.compile(rf"/ms/o/{re.escape(awalan)}[^/?#]+"), timeout=a.bajet_s * 1000)
        pg.wait_for_load_state("networkidle")
        pg.wait_for_timeout(2000)  # the one fixed wait: a late second POST would show up here
        baru = tenan_baharu(a.db, sebelum)
        s.rekod("(d) tempah iphone13-ms dwiklik butang guru: tepat 1 POST, tiba di rumah organisasi, tepat 1 tenan baharu",
                len(pos) == 1 and len(baru) == 1 and urlparse(pg.url).path == f"/ms/o/{baru[0]['slug']}",
                {"bil_post": len(pos), "tenan_baharu": len(baru), "url": pg.url, "saat": saat(mula)})
    finally:
        ctx.close()


def teks_had(pg, minit: int) -> tuple[str, bool]:
    jangka = mesej_teras("en", "ralat.demo.had", minit=minit)
    return jangka, pg.locator("[role=alert]", has_text=jangka).count() > 0


def semak_e(s: Semakan, b, a, d: Path | None) -> None:
    mula = time.monotonic()
    tetapan = tetapan_demo_app("tempah")
    n, m = tetapan["had"]["permulaan"], tetapan["had"]["tetingkapMinit"]
    butang = [x["kunci"] for x in tetapan["butang"]]
    ip = alamat_rawak()  # chosen once: no other check uses it
    sebelum = id_tenan(a.db)
    ctx, _ = konteks_demo(b, TELEFON_320, "e-tempah-satu", ip)
    slug_set: list[str] = []
    try:
        pg = ctx.new_page()
        for i in range(n):
            pg.goto(f"{a.url}/en/masuk?demo=1", wait_until="networkidle", timeout=120_000)
            slug, _saat = tekan_demo(pg, "en", butang[i % len(butang)], a.bajet_s)
            slug_set.append(slug)
    finally:
        ctx.close()
    dicipta = tenan_baharu(a.db, sebelum)
    s.rekod(f"(e) tempah satu alamat: {n} tekan (N) semuanya sampai rumah organisasi, tenan sama, satu tenan baharu",
            len(slug_set) == n and len(set(slug_set)) == 1 and len(dicipta) == 1 and dicipta[0]["slug"] == slug_set[0],
            {"N": n, "M": m, "alamat": ip, "tekan_berjaya": len(slug_set), "slug_berbeza": len(set(slug_set)),
             "tenan_baharu": len(dicipta), "saat": saat(mula)})
    if len(slug_set) != n:
        return
    mula = time.monotonic()
    tenan_antara = id_tenan(a.db)
    ctx2, _ = konteks_demo(b, TELEFON_320, "e-tempah-dua", ip)
    try:
        pg = ctx2.new_page()
        pg.goto(f"{a.url}/en/masuk?demo=1", wait_until="networkidle", timeout=120_000)
        tekan, _teks = cari_butang(pg, "en", butang[0])
        tekan.wait_for(timeout=15_000)
        tekan.click()
        pg.wait_for_url(re.compile(r"/en/masuk\?.*demo=had"), timeout=a.bajet_s * 1000)
        pg.wait_for_load_state("networkidle")
        u = urlparse(pg.url)
        q = parse_qs(u.query)
        k = int(q.get("minit", ["0"])[0] or 0)
        jangka, nampak = teks_had(pg, k)
        tenan_selepas = id_tenan(a.db)
        s.rekod(f"(e) tempah tekan ke-{n + 1} dari alamat sama (konteks baharu): /en/masuk?demo=had&minit=k, "
                "teks ralat.demo.had, tiada tenan",
                u.path == "/en/masuk" and q.get("demo") == ["had"] and 1 <= k <= m and nampak
                and tenan_selepas == tenan_antara,
                {"url": pg.url, "minit": k, "M": m, "teks_dijangka": jangka, "teks_nampak": nampak,
                 "tenan_sebelum": len(tenan_antara), "tenan_selepas": len(tenan_selepas), "saat": saat(mula)})
        foto(pg, d, "demo-tolak-e-had")
    finally:
        ctx2.close()
    mula = time.monotonic()
    ctx3, ip_lain = konteks_demo(b, TELEFON_320, "e-tempah-lain")
    try:
        pg = ctx3.new_page()
        sebelum = id_tenan(a.db)
        pg.goto(f"{a.url}/en/masuk?demo=1", wait_until="networkidle", timeout=120_000)
        slug, _saat = tekan_demo(pg, "en", butang[0], a.bajet_s)
        baru = tenan_baharu(a.db, sebelum)
        s.rekod("(e) tempah alamat LAIN masih boleh mula (tidak terjejas, D8)",
                len(baru) == 1 and baru[0]["slug"] == slug and ip_lain != ip,
                {"slug": slug, "tenan_baharu": len(baru), "saat": saat(mula)})
    finally:
        ctx3.close()


def semak_f(s: Semakan, b, nama: str, url: str, d: Path | None) -> None:
    mula = time.monotonic()
    ctx, _ip = konteks_demo(b, TELEFON_320, f"f-{nama}")
    try:
        pg = ctx.new_page()
        kunci = [x["kunci"] for x in tetapan_demo_app(nama)["butang"]]
        for lang in ("ms", "en"):
            pg.goto(f"{url}/{lang}/masuk?demo=1", wait_until="networkidle", timeout=120_000)
            nampak = {k: cari_butang(pg, lang, k)[0].is_visible() for k in kunci}
            sw, cw = limpah(pg)
            s.rekod(f"(f) {nama} 320x640 /{lang}/masuk?demo=1: semua butang demo kelihatan, tanpa limpahan mendatar",
                    all(nampak.values()) and sw <= cw, {"butang": nampak, "sw": sw, "cw": cw, "saat": saat(mula)})
            if lang == "ms":
                foto(pg, d, f"demo-tolak-f-{nama}")
    finally:
        ctx.close()


def semak(s: Semakan, b, p, a: argparse.Namespace, d: Path | None, run: int) -> None:
    for nama, url in aplikasi_url(a):
        langkah(s, f"(a) {nama}", lambda: semak_a(s, b, a, nama, url))
        langkah(s, f"(b) {nama}", lambda: semak_b(s, b, a, nama, url))
        langkah(s, f"(c) {nama}", lambda: semak_c(s, b, a, nama, url))
    langkah(s, "(d) tempah", lambda: semak_d(s, b, p, a))
    langkah(s, "(e) tempah", lambda: semak_e(s, b, a, d))
    for nama, url in aplikasi_url(a):
        langkah(s, f"(f) {nama}", lambda: semak_f(s, b, nama, url, d))


def tambah_hujah(ap: argparse.ArgumentParser) -> None:
    ap.add_argument("--url-hadir", default=os.environ.get("HADIR_URL", "http://localhost:3102"),
                    help="Hadir base URL (--url is Tempah)")


def main() -> int:
    return jalan_demo(__doc__, "http://localhost:3106", "TEMPAH_URL", semak, tambah_hujah)


if __name__ == "__main__":
    sys.exit(main())

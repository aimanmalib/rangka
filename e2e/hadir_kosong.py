#!/usr/bin/env python3
"""Empty and refusal screens of Hadir (task 34, R14 R7 R8) — WebKit. READ ONLY: nothing is created or deleted in the database.

Faces: iPhone 13 (ms), 320x640 (en), 1440x900 (ms). Per face, each check is printed as LULUS/GAGAL with measurements.
The second demo organisation (bengkel-seri-jati) has no Hadir sesi, so its screens are empty; the first (sk-cempaka-biru) supplies
real sesi ids for the cross-organisation cases. If bengkel has any sesi at all the suite prints one GAGAL with the count.
  (a) bengkel pentadbir and staf: the sesi list shows kosong.tajuk and kosong.teks and an "open a sesi" link (href ends
      with /sesi/baharu, every such link >= 44 px tall, EXACTLY ONE such link on the page: the one inside the empty state); bengkel pengguna: kosong.tajukPengguna and kosong.teksPengguna, no such link;
  (b) bengkel pentadbir report (current week): kosong texts, no download link (a[download] and a CSV href: 0), the three export
      controls are text with aria-disabled="true" and the reason is shown;
  (c) bengkel pengguna "saya": saya.kosong texts;
  (d) "not available" is ONE page: bengkel pengguna opens the check-in URL of (1) an unknown id, (2) a real cempaka sesi id under
      the bengkel slug; cempaka pengguna opens (3) a CLOSED cempaka sesi under the cempaka slug. The visible main text is identical
      in the three and holds the daftar.tidakTersedia texts, the HTTP status is the same, the HTML holds no title of any cempaka
      sesi and main holds no input field;
  (e) not a member: bengkel pengguna opens the cempaka organisation: the refusal panel (hadir.akses), no cempaka sesi title and no
      cempaka organisation name in the HTML;
  (f) no permission: bengkel staf opens the report and the settings page (their own tiadaAkses texts and the back link, >= 44 px);
      bengkel pengguna opens sesi/baharu (hadir.tiadaIzin texts);
  (g) every screen of (a)-(f): exactly one h1, scrollWidth <= clientWidth, no element with backdrop-filter.
Screenshots of (a) pentadbir, (b) and (d) go to --gambar as hadir-kosong-<face>-<case>.png. Waits are by conditions.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_kosong.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB. Accounts and password come from packages/teras/benih.json; texts from
apps/hadir/mesej/<lang>.json; paths of the navigation from apps/hadir/konfig.json (the sesi/baharu and hadir/<id> paths are
the routes of the app).
"""

from __future__ import annotations

import sys
import uuid
from contextlib import closing
from pathlib import Path

from playwright.sync_api import Page

from hadir_asas import jalan_suite, muka_biasa, sambung
from hadir_layout import AKAR, Semakan, baca_json
from hadir_sesi import masuk

TAMAT = 60_000
SENTUH = 44
UKUR_JS = """() => ({
  h1: document.querySelectorAll('h1').length,
  sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
  filter: [...document.querySelectorAll('*')].filter(e => { const g = getComputedStyle(e);
    return (g.backdropFilter && g.backdropFilter !== 'none') || (g.webkitBackdropFilter && g.webkitBackdropFilter !== 'none'); }).length
})"""
PERIKSA_BENGKEL = {"selesai": False}


def baris_db(db: Path, q: str, *arg) -> list[tuple]:
    with closing(sambung(db)) as c:
        return c.execute(q, arg).fetchall()


def akaun(benih: dict, slug: str, peranan: str) -> str:
    return next(a["emel"] for o in benih["organisasi"] if o["slug"] == slug for a in o["ahli"] if a["peranan"] == peranan)


def sama(teks: str) -> str:
    return " ".join(teks.split())


def teks_main(pg: Page) -> str:
    return sama(pg.locator("main").first.inner_text())


def muat(pg: Page, url: str) -> int:
    """Open a page, wait for its heading; returns the HTTP status."""
    r = pg.goto(url, wait_until="networkidle", timeout=120_000)
    pg.wait_for_selector("main h1", timeout=TAMAT)
    return r.status if r else 0


def semak_umum(s: Semakan, pg: Page, label: str, kes: str) -> None:
    """(g) one h1, no horizontal overflow, no backdrop-filter."""
    u = pg.evaluate(UKUR_JS)
    s.rekod(f"(g) {label} {kes}: satu h1, scrollWidth <= clientWidth, tiada backdrop-filter",
            u["h1"] == 1 and u["sw"] <= u["cw"] and u["filter"] == 0, u)


def ada_teks(pg: Page, *bahagian: str) -> bool:
    teks = teks_main(pg)
    return all(sama(b) in teks for b in bahagian)


def gambar(pg: Page, d: Path | None, label: str, kes: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-kosong-{label}-{kes}.png"))


def pautan_tinggi(pg: Page, hujung: str) -> dict:
    """Links in main whose href ends with `hujung`: how many, and the smallest height."""
    p = pg.locator(f'main a[href$="{hujung}"]')
    tinggi = [p.nth(i).bounding_box()["height"] for i in range(p.count())]
    return {"bil": len(tinggi), "terkecil": round(min(tinggi), 1) if tinggi else 0}


def semak_senarai(s: Semakan, b, opts, label, lang, a, benih, h, d, bengkel: str) -> None:
    sl, kata = h["senarai"], benih["kataLaluanDemo"]
    for peranan in ("pentadbir", "staf"):
        ctx, pg = masuk(b, opts, a.url, lang, bengkel, akaun(benih, bengkel, peranan), kata)
        pg.wait_for_selector("main h1", timeout=TAMAT)
        p = pautan_tinggi(pg, "/sesi/baharu")
        s.rekod(f"(a) {label} {peranan}: kosong.tajuk + kosong.teks, tepat satu pautan '{sl['buka']}' (/sesi/baharu) >= {SENTUH} px",
                ada_teks(pg, sl["kosong"]["tajuk"], sl["kosong"]["teks"]) and p["bil"] == 1 and p["terkecil"] >= SENTUH - 0.5, p)
        semak_umum(s, pg, label, f"senarai {peranan}")
        if peranan == "pentadbir":
            gambar(pg, d, label, "senarai")
        ctx.close()


def semak_pengguna(s: Semakan, ctx, pg: Page, label, lang, a, benih, m, d, bengkel, cempaka, laluan) -> None:
    h, sl = m["hadir"], m["hadir"]["senarai"]
    asas = f"{a.url}/{lang}/o/{bengkel}"
    # (a) pengguna: pengguna texts and no open link (the page is the one login lands on).
    pg.wait_for_selector("main h1", timeout=TAMAT)
    p = pautan_tinggi(pg, "/sesi/baharu")
    s.rekod(f"(a) {label} pengguna: kosong.tajukPengguna + teksPengguna, tiada pautan buka sesi",
            ada_teks(pg, sl["kosong"]["tajukPengguna"], sl["kosong"]["teksPengguna"]) and p["bil"] == 0, p)
    semak_umum(s, pg, label, "senarai pengguna")
    # (c) saya.
    muat(pg, asas + laluan["saya"])
    s.rekod(f"(c) {label} pengguna saya: saya.kosong.tajuk + teks", ada_teks(pg, h["saya"]["kosong"]["tajuk"], h["saya"]["kosong"]["teks"]), {})
    semak_umum(s, pg, label, "saya")
    semak_tidak_tersedia(s, ctx, pg, label, lang, a, benih, m, d, bengkel, cempaka)
    # (e) not a member of cempaka.
    muat(pg, f"{a.url}/{lang}/o/{cempaka}")
    html = ctx.request.get(f"{a.url}/{lang}/o/{cempaka}").text() + pg.content()
    tajuk_sesi = [r[0] for r in baris_db(a.db_path, "SELECT s.tajuk FROM sesi_hadir s JOIN organisasi o ON o.id = s.organisasi_id WHERE o.slug = ?", cempaka)]
    nama_org = next(o["nama"] for o in benih["organisasi"] if o["slug"] == cempaka)
    bocor = [t for t in tajuk_sesi + [nama_org] if t in html]
    s.rekod(f"(e) {label} bukan ahli: panel hadir.akses, tiada tajuk sesi dan nama organisasi cempaka dalam HTML",
            ada_teks(pg, h["akses"]["tajuk"], h["akses"]["teks"]) and not bocor, {"bocor": bocor, "sesi_diperiksa": len(tajuk_sesi)})
    semak_umum(s, pg, label, "bukan ahli")
    # (f3) pengguna may not open a sesi.
    muat(pg, f"{asas}/sesi/baharu")
    s.rekod(f"(f) {label} pengguna sesi/baharu: hadir.tiadaIzin tajuk + teks", ada_teks(pg, h["tiadaIzin"]["tajuk"], h["tiadaIzin"]["teks"]), {})
    semak_umum(s, pg, label, "tiada izin sesi baharu")


def semak_tidak_tersedia(s: Semakan, ctx, pg: Page, label, lang, a, benih, m, d, bengkel, cempaka) -> None:
    """(d) three ways to a sesi that is not there look the same."""
    t = m["hadir"]["daftar"]["tidakTersedia"]
    sesi_cempaka = baris_db(a.db_path, "SELECT s.id, s.status FROM sesi_hadir s JOIN organisasi o ON o.id = s.organisasi_id WHERE o.slug = ?", cempaka)
    tutup = [i for i, st in sesi_cempaka if st == "ditutup"]
    tajuk_sesi = [r[0] for r in baris_db(a.db_path, "SELECT tajuk FROM sesi_hadir")]
    if not sesi_cempaka or not tutup:
        s.rekod(f"(d) {label} data cempaka: ada sesi dan satu yang ditutup", False, {"sesi": len(sesi_cempaka), "ditutup": len(tutup)})
        return
    kes = [(pg, f"{a.url}/{lang}/o/{bengkel}/hadir/tiada-{uuid.uuid4()}"),
           (pg, f"{a.url}/{lang}/o/{bengkel}/hadir/{sesi_cempaka[0][0]}")]
    hasil = []
    for halaman, url in kes:
        status = muat(halaman, url)
        hasil.append((status, teks_main(halaman), halaman.locator("main input, main textarea").count(),
                      ctx.request.get(url).text() + halaman.content()))
        semak_umum(s, halaman, label, f"tidak tersedia {len(hasil)}")
    ctx2, pg2 = masuk(pg.context.browser, a.opts, a.url, lang, cempaka, akaun(benih, cempaka, "pengguna"), benih["kataLaluanDemo"])
    url3 = f"{a.url}/{lang}/o/{cempaka}/hadir/{tutup[0]}"
    status3 = muat(pg2, url3)
    hasil.append((status3, teks_main(pg2), pg2.locator("main input, main textarea").count(), ctx2.request.get(url3).text() + pg2.content()))
    semak_umum(s, pg2, label, "tidak tersedia 3")
    gambar(pg2, a.gambar_dir, label, "tidak-tersedia")
    ctx2.close()
    teks = [x[1] for x in hasil]
    bocor = [t_ for x in hasil for t_ in tajuk_sesi if len(t_) >= 4 and t_ in x[3]]
    s.rekod(f"(d) {label} tidak tersedia: teks main sama dalam tiga kes dan = daftar.tidakTersedia, status HTTP sama, tiada tajuk sesi, tiada input",
            len(set(teks)) == 1 and sama(t["tajuk"]) in teks[0] and sama(t["teks"]) in teks[0] and len({x[0] for x in hasil}) == 1
            and not bocor and all(x[2] == 0 for x in hasil),
            {"status": [x[0] for x in hasil], "sama": len(set(teks)) == 1, "input": [x[2] for x in hasil], "bocor": bocor[:3]})


def semak_laporan(s: Semakan, b, opts, label, lang, a, benih, m, d, bengkel, laluan) -> None:
    h, k = m["hadir"], m["hadir"]["laporan"]
    kata, asas = benih["kataLaluanDemo"], f"{a.url}/{lang}/o/{bengkel}"
    ctx, pg = masuk(b, opts, a.url, lang, bengkel, akaun(benih, bengkel, "pentadbir"), kata)
    muat(pg, asas + laluan["laporan"])
    mati = pg.locator('[data-csv][aria-disabled="true"]')
    pautan = {"download": pg.locator("a[download]").count(), "csv": pg.locator('a[href*="/laporan/csv"]').count()}
    label_mati = [mati.nth(i).inner_text().strip() for i in range(mati.count())]
    jangka = sorted(k["csv"]["butang"].values())
    s.rekod(f"(b) {label} pentadbir laporan: kosong texts, tiada pautan muat turun, tiga kawalan aria-disabled + sebab",
            ada_teks(pg, k["kosong"]["tajuk"], k["kosong"]["teks"], k["csv"]["kosongSebab"]) and pautan == {"download": 0, "csv": 0}
            and sorted(label_mati) == jangka, {**pautan, "mati": label_mati})
    semak_umum(s, pg, label, "laporan kosong")
    gambar(pg, d, label, "laporan")
    ctx.close()
    ctx, pg = masuk(b, opts, a.url, lang, bengkel, akaun(benih, bengkel, "staf"), kata)
    for kunci, teks in (("laporan", k["tiadaAkses"]), ("tetapan", h["tetapan"]["tiadaAkses"])):
        muat(pg, asas + laluan[kunci])
        p = pautan_tinggi(pg, f"/o/{bengkel}")
        s.rekod(f"(f) {label} staf {kunci}: tiadaAkses tajuk + teks, pautan kembali (>= {SENTUH} px)",
                ada_teks(pg, teks["tajuk"], teks["teks"]) and pg.locator("main h1").inner_text().strip() == teks["tajuk"]
                and pg.locator(f'main a[href$="/o/{bengkel}"]').first.inner_text().strip() == teks["pulang"]
                and p["bil"] >= 1 and p["terkecil"] >= SENTUH - 0.5, p)
        semak_umum(s, pg, label, f"tiada akses {kunci}")
    ctx.close()


def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    bengkel, cempaka = benih["organisasi"][1]["slug"], benih["organisasi"][0]["slug"]
    laluan = {n["kunci"]: n["laluan"] for n in baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["navigasi"]}
    a.opts, a.db_path, a.gambar_dir = opts, Path(a.db), d
    if not PERIKSA_BENGKEL["selesai"]:
        PERIKSA_BENGKEL["selesai"] = True
        n = baris_db(a.db_path, "SELECT count(*) FROM sesi_hadir s JOIN organisasi o ON o.id = s.organisasi_id WHERE o.slug = ?", bengkel)[0][0]
        s.rekod(f"(prasyarat) {bengkel} tiada sesi Hadir (bilangan = 0)", n == 0, {"bilangan_sesi": n})
    semak_senarai(s, b, opts, label, lang, a, benih, m["hadir"], d, bengkel)
    semak_laporan(s, b, opts, label, lang, a, benih, m, d, bengkel, laluan)
    ctx, pg = masuk(b, opts, a.url, lang, bengkel, akaun(benih, bengkel, "pengguna"), benih["kataLaluanDemo"])
    semak_pengguna(s, ctx, pg, label, lang, a, benih, m, d, bengkel, cempaka, laluan)
    ctx.close()


def main() -> int:
    return jalan_suite(__doc__, lambda _db: 0, muka_biasa, semak_muka)


if __name__ == "__main__":
    sys.exit(main())

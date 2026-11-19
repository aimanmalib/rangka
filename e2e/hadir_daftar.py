#!/usr/bin/env python3
"""Check-in page of Hadir (task 21, R7 R8 R14) — WebKit.

Faces: iPhone 13 (ms), 320x640 (en), 1440x900 (ms). Per face, each check is printed as LULUS/GAGAL with measurements:
  (a) staf opens an `e2e-` sesi; a pengguna reaches the check-in page from the link on the sesi list AND from the QR URL
      printed on the projector page; neither page URL has a query; the field has inputmode numeric, one-time-code,
      pattern, maxlength = the sesi's `panjang_kod`, and keeps digits only;
  (b) a wrong kod: the translated refusal text, the field cleared and focused (between the top bar and the bottom
      navigation), no kehadiran row, one wrong attempt counted;
  (c) the right kod (read from `kod_tetingkap`): success text with the local time (minute and second equal the stored
      instant in the organisation's zone) and the status, the form gone, exactly one kehadiran row, the audit row of the
      check-in holds no kod;
  (d) a reload shows "already marked" with the SAME time text; a second tab that still had the form, submitted after
      the success, shows the same; still one row;
  (e) a second pengguna enters wrong kods up to the sesi's `had_salah`; the next try (with the right kod) shows the
      lockout text with seconds counting down on screen and the button disabled; one `hadir.kunci` audit row with no
      kod; no kehadiran row for that person;
  (f) a third pengguna had the form open; staf closes the sesi; submitting shows "closed" and removes the form; a reload
      shows the not-available panel, and its text, title and HTTP status equal those for an unknown id and for the id
      of this sesi opened inside the OTHER organisation (as a member of that one); the closed sesi's title is nowhere in it;
  (g) no horizontal overflow; field and button >= 44 px tall (full width on a phone), numeric figures in the field;
  (h) no kod (any stored one, or any typed) in the server HTML of the page, nor in any server action response;
  (i) after (b), (c) and (e) the whole result region (`[data-hasil]`) lies between the bottom of the sticky top bar
      (`[data-bar-rangka]`) and the top of the fixed bottom navigation (`[data-nav-rangka]`; innerHeight on the 1440 rail),
      measured once its rect is equal in two consecutive animation frames.
Every sesi this script creates (title prefix `e2e-`) is deleted at the end and on SIGTERM, with its jangkaan, kod,
kehadiran, cubaan and audit rows (see `bersihkan` in hadir_sesi.py). The lockout is not waited out (it lasts `saat_kunci`).

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_daftar.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB; screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR. Accounts and password
come from packages/teras/benih.json (first organisation; the second is "the other one"); texts from
apps/hadir/mesej/<lang>.json.
"""

from __future__ import annotations

import re
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Callable
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from playwright.sync_api import Page

from hadir_asas import (baris_sesi, buka_sesi, hidrat_borang, jalan_suite, kod_db, mengandungi_kod, muka_biasa, sambung,
                        semak_hasil_tampak)
from hadir_layout import AKAR, Semakan, baca_json, bulat
from hadir_sesi import AWALAN, FOKUS_JS, bersihkan, emel, masuk

TINGGI_SENTUH = 44
BORANG = "main form"
UKUR_JS = """() => {
  const f = document.querySelector('main form'), i = f.querySelector('input'), b = f.querySelector('button[type=submit]');
  const r = e => e ? e.getBoundingClientRect() : null, fr = r(f), ir = r(i), br = r(b);
  return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, formW: fr.width,
           inputW: ir.width, inputH: ir.height, btnW: br ? br.width : null, btnH: br ? br.height : null,
           angka: getComputedStyle(i).fontVariantNumeric, inputmode: i.inputMode, ac: i.autocomplete,
           pola: i.getAttribute('pattern'), maks: i.maxLength };
}"""


def tunggu(syarat: Callable[[], bool], batas: float = 30.0, selang: float = 0.1) -> bool:
    """Poll `syarat` until it is true or `batas` seconds pass (no fixed sleeps)."""
    akhir = time.time() + batas
    while time.time() < akhir:
        if syarat():
            return True
        time.sleep(selang)
    return syarat()


def padan_templat(templat: str, nama: str) -> re.Pattern:
    """Regex of a message with one `{nama}` placeholder; group 1 is the value."""
    kiri, _, kanan = templat.partition("{" + nama + "}")
    return re.compile("^" + re.escape(kiri) + "(.+?)" + re.escape(kanan) + "$", re.S)


def padan_saat(templat: str) -> re.Pattern:
    """Regex of the lockout message: `{saat}` or an ICU plural on saat; group 1 is the seconds."""
    hasil, akhir = "", 0
    for x in re.finditer(r"\{saat\}|\{saat,\s*plural,\s*one\s*\{#([^}]*)\}\s*other\s*\{#([^}]*)\}\s*\}", templat):
        hasil += re.escape(templat[akhir:x.start()])
        hasil += r"(\d+)" if x.group(0) == "{saat}" else rf"(\d+)(?:{re.escape(x.group(1))}|{re.escape(x.group(2))})"
        akhir = x.end()
    return re.compile("^" + hasil + re.escape(templat[akhir:]) + "$")


class Respons:
    """POST responses of a page (the server action answers); read before the page navigates, so no body is lost."""

    def __init__(self) -> None:
        self.tunda: list = []
        self.teks: list[str] = []
        self.tak_terbaca = 0

    def pasang(self, pg: Page) -> None:
        pg.on("response", lambda r: self.tunda.append(r) if r.request.method == "POST" else None)

    def baca(self) -> None:
        for r in self.tunda:
            try:
                self.teks.append(r.text())
            except Exception:
                self.tak_terbaca += 1
        self.tunda.clear()


def tanya(db: Path, sql: str, *arg) -> list[tuple]:
    with sambung(db) as c:
        return c.execute(sql, arg).fetchall()


def kehadiran_db(db: Path, sid: str) -> list[tuple]:
    return tanya(db, "SELECT k.id, p.email, k.pada, k.status FROM kehadiran k JOIN pengguna p ON p.id = k.pengguna_id "
                     "WHERE k.sesi_id = ?", sid)


def kod_terkini(db: Path, sid: str) -> str:
    return tanya(db, "SELECT kod FROM kod_tetingkap WHERE sesi_id = ? ORDER BY tetingkap DESC LIMIT 1", sid)[0][0]


def kod_salah(db: Path, sid: str) -> str:
    """Digits of the sesi's length that are not a stored kod."""
    n = baris_sesi(db, sid)["panjang_kod"]
    return next(c for c in ("1" * n, "2" * n, "3" * n) if c not in kod_db(db, sid))


def zon_org(db: Path, slug: str) -> str:
    r = tanya(db, "SELECT json_extract(t.data, '$.zonMasa') FROM tetapan t JOIN organisasi o ON o.id = t.organisasi_id "
                  "WHERE o.slug = ?", slug)
    return r[0][0] if r and r[0][0] else baca_json(AKAR / "packages/teras/tetapan.lalai.json")["zonMasa"]


def hantar(pg: Page, kod: str) -> None:
    pg.locator(f"{BORANG} input").fill(kod)
    pg.locator(f"{BORANG} button[type=submit]").click()


def teks_hasil(pg: Page) -> str:
    return pg.locator("[data-hasil-teks]").first.inner_text().strip()


def tunggu_hasil(pg: Page, jenis: str, batas: int = 30_000) -> bool:
    try:
        pg.wait_for_selector(f'[data-hasil="{jenis}"]', timeout=batas)
        return True
    except Exception:
        return False


def sedia_borang(pg: Page) -> None:
    pg.wait_for_selector(f"{BORANG} input", timeout=60_000)
    hidrat_borang(pg)


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-daftar-{nama}.png"))


def semak_masuk(s, ctx, pg: Page, a, lang, slug, sid, tajuk, h, alamat: str, panjang: int, label: str) -> Page:
    """(a) Reach the page from the list link and from the QR URL. Returns the second tab (loaded from the QR URL)."""
    pautan = (pg.locator(f'ul[aria-label="{h["senarai"]["labelSenarai"]}"] > li')
              .filter(has=pg.locator("h2", has_text=tajuk)).locator("a"))
    pautan.first.click()
    pg.wait_for_url(re.compile(rf"/hadir/{re.escape(sid)}$"), timeout=60_000)
    sedia_borang(pg)
    u = urlparse(pg.url)
    pg2 = ctx.new_page()
    pg2.goto(a.url + urlparse(alamat).path, wait_until="networkidle", timeout=120_000)
    sedia_borang(pg2)
    u2 = urlparse(pg2.url)
    s.rekod(f"(a) {label} halaman tanda hadir dari pautan senarai dan dari URL QR; URL tanpa query",
            u.path == f"/{lang}/o/{slug}/hadir/{sid}" and u.query == ""
            and re.fullmatch(rf"/(ms|en)/o/{re.escape(slug)}/hadir/{re.escape(sid)}", u2.path) is not None and u2.query == ""
            and pg.locator("main h1").first.inner_text() == tajuk,
            {"senarai": u.path, "qr": u2.path, "query": [u.query, u2.query]})
    inp = pg.locator(f"{BORANG} input")
    # The browser cuts typed/pasted text at maxLength BEFORE the digit filter runs: keep the dirty input within
    # `panjang` characters, then check the length cap on its own.
    inp.fill("1a2-3")
    tapis = inp.input_value()
    inp.fill("9" * (panjang + 2))
    had = inp.input_value()
    ukur = pg.evaluate(UKUR_JS)
    s.rekod(f"(a) {label} medan kod: numerik, one-time-code, pattern, maxlength = panjang kod; hanya digit",
            ukur["inputmode"] == "numeric" and ukur["ac"] == "one-time-code" and ukur["pola"] == "[0-9]*"
            and ukur["maks"] == panjang and tapis == "123" and had == "9" * panjang,
            {"inputmode": ukur["inputmode"], "autocomplete": ukur["ac"], "pattern": ukur["pola"], "maxlength": ukur["maks"],
             "panjang_kod": panjang, "nilai_selepas_tapis": tapis, "nilai_had": had})
    inp.fill("")
    return pg2


def semak_susun(s, pg: Page, lebar: int, label: str, d: Path | None) -> None:
    """(g) Overflow, touch size, full width on a phone, tabular figures."""
    u = pg.evaluate(UKUR_JS)
    penuh = lebar >= 1024 or (abs(u["inputW"] - u["formW"]) <= 1 and abs(u["btnW"] - u["formW"]) <= 1)
    s.rekod(f"(g) {label} tiada limpahan; medan dan butang >= {TINGGI_SENTUH} px, lebar penuh di telefon, angka tabular",
            u["sw"] <= u["cw"] and u["inputH"] >= TINGGI_SENTUH and u["btnH"] >= TINGGI_SENTUH and penuh
            and "tabular-nums" in u["angka"], bulat(u))
    gambar(pg, d, f"{label}-borang")


def semak_salah(s, pg: Page, db: Path, sid, slug, benih, m, label, d, sink, kumpul: set) -> None:
    """(b) A wrong kod: text, field cleared and focused in view, nothing created, one attempt counted."""
    salah = kod_salah(db, sid)
    kumpul.add(salah)
    hantar(pg, salah)
    ada = tunggu_hasil(pg, "kodSalah")
    teks = teks_hasil(pg) if ada else ""
    pg.wait_for_function("() => document.activeElement && document.activeElement.tagName === 'INPUT'", timeout=10_000)
    nilai = pg.locator(f"{BORANG} input").input_value()
    kotak = pg.evaluate(FOKUS_JS)
    tampak = kotak["atas"] >= kotak["barBawah"] - 0.5 and kotak["bawah"] <= kotak["ruangBawah"] + 0.5
    bil = tanya(db, "SELECT bil FROM cubaan_kod WHERE sesi_id = ?", sid)
    s.rekod(f"(b) {label} kod salah: teks terjemahan, medan dikosongkan + difokus tampak, tiada kehadiran, satu percubaan",
            teks == m["ralat"]["hadir"]["kodSalah"] and nilai == "" and tampak and not kehadiran_db(db, sid)
            and [r[0] for r in bil] == [1] and "kod" not in urlparse(pg.url).query and urlparse(pg.url).query == "",
            {"teks": teks, "nilai": nilai, "fokus_tampak": tampak, "baris_cubaan": bil, "url": urlparse(pg.url).path,
             **{k: round(v, 1) for k, v in kotak.items() if isinstance(v, float)}})
    semak_hasil_tampak(s, pg, "kodSalah", label)
    gambar(pg, d, f"{label}-kod-salah")
    sink.baca()


def semak_betul(s, pg: Page, db: Path, sid, slug, emel_a, m, label, d, sink, kumpul: set) -> str:
    """(c) The right kod: success text, local time, status, one row, audit without the kod. Returns the time text."""
    kod = kod_terkini(db, sid)
    kumpul.update(kod_db(db, sid))
    hantar(pg, kod)
    ada = tunggu_hasil(pg, "berjaya")
    teks = teks_hasil(pg) if ada else ""
    pada_teks = pg.locator("[data-pada]").first.inner_text().strip() if ada else ""
    status = pg.locator("[data-status-hadir]").first.inner_text().strip() if ada else ""
    nilai = padan_templat(m["hadir"]["daftar"]["masa"], "pada").match(pada_teks)
    masa = nilai.group(1) if nilai else ""
    baris = kehadiran_db(db, sid)
    ms = baris[0][2] if baris else 0
    lokal = datetime.fromtimestamp(ms / 1000, ZoneInfo(zon_org(db, slug)))
    cocok = re.search(rf"(?<!\d){lokal.minute:02d}[:.]{lokal.second:02d}(?!\d)", masa) is not None
    audit = tanya(db, "SELECT tindakan, butiran FROM audit WHERE sasaran = ?", f"kehadiran:{baris[0][0]}") if baris else []
    bocor = [k for k in kumpul | {kod} if any(k in (x[1] or "") for x in audit)]
    s.rekod(f"(c) {label} kod betul: teks berjaya + masa tempatan + status, borang hilang, satu baris, audit tanpa kod",
            ada and teks == m["status"]["hadir"]["berjaya"] and cocok
            and status == m["hadir"]["daftar"]["status"].replace("{status}", m["status"]["hadir"]["hadir"])
            and pg.locator(f"{BORANG} input").count() == 0 and len(baris) == 1 and baris[0][1] == emel_a
            and [x[0] for x in audit] == ["kehadiran.daftar"] and not bocor,
            {"teks": teks, "masa": masa, "status": status, "baris": len(baris), "audit": [x[0] for x in audit],
             "minit_saat_db": f"{lokal.minute:02d}:{lokal.second:02d}", "bocor_audit": len(bocor)})
    semak_hasil_tampak(s, pg, "berjaya", label)
    gambar(pg, d, f"{label}-berjaya")
    sink.baca()
    return masa


def semak_sudah(s, pg: Page, pg2: Page, db: Path, sid, m, masa: str, label, d, sink) -> None:
    """(d) A reload and a stale second tab both say "already marked" with the original time; still one row."""
    pg.reload(wait_until="networkidle")
    ada = tunggu_hasil(pg, "sudahHadir")
    dari_muat = padan_templat(m["status"]["hadir"]["sudahHadir"], "pada").match(teks_hasil(pg)) if ada else None
    kod = kod_terkini(db, sid)
    hantar(pg2, kod)
    ada2 = tunggu_hasil(pg2, "sudahHadir")
    dari_tab = padan_templat(m["status"]["hadir"]["sudahHadir"], "pada").match(teks_hasil(pg2)) if ada2 else None
    s.rekod(f"(d) {label} muat semula dan tab kedua: sudah hadir dengan masa asal yang sama, masih satu baris",
            bool(dari_muat) and bool(dari_tab) and dari_muat.group(1) == masa and dari_tab.group(1) == masa
            and len(kehadiran_db(db, sid)) == 1 and pg.locator(f"{BORANG} input").count() == 0,
            {"asal": masa, "muat_semula": dari_muat.group(1) if dari_muat else None,
             "tab_kedua": dari_tab.group(1) if dari_tab else None, "baris": len(kehadiran_db(db, sid))})
    gambar(pg, d, f"{label}-sudah-hadir")
    sink.baca()


def semak_kunci(s, pg: Page, db: Path, sid, emel_b, m, label, d, sink, kumpul: set) -> None:
    """(e) Wrong kods up to the limit lock the person out; the next try, even with the right kod, is refused."""
    baris = baris_sesi(db, sid)
    for i in range(1, baris["had_salah"] + 1):
        salah = kod_salah(db, sid)
        kumpul.add(salah)
        hantar(pg, salah)
        tunggu(lambda: tanya(db, "SELECT c.bil FROM cubaan_kod c JOIN pengguna p ON p.id = c.pengguna_id "
                                 "WHERE c.sesi_id = ? AND p.email = ?", sid, emel_b) == [(i,)])
        pg.wait_for_function("() => !document.querySelector('main form button[type=submit]')?.hasAttribute('aria-busy')")
    kumpul.update(kod_db(db, sid))
    hantar(pg, kod_terkini(db, sid))
    ada = tunggu_hasil(pg, "terkunci")
    baki = pg.locator("[data-baki]")
    awal = int(baki.first.get_attribute("data-baki") or 0) if ada else 0
    teks = baki.first.inner_text().strip() if ada else ""
    padan = padan_saat(m["ralat"]["hadir"]["terkunci"]).match(teks)
    try:  # the seconds go down on screen, counted in the browser
        pg.wait_for_function("(a) => Number(document.querySelector('[data-baki]').dataset.baki) < a", arg=awal, timeout=15_000)
        turun = True
    except Exception:
        turun = False
    mati = pg.locator(f"{BORANG} button[type=submit]").is_disabled() if ada else False
    kunci = tanya(db, "SELECT butiran FROM audit WHERE tindakan = 'hadir.kunci' AND sasaran = ?", f"sesi:{sid}")
    s.rekod(f"(e) {label} kunci selepas {baris['had_salah']} kod salah: teks dengan saat yang berkurang, butang mati, "
            "satu audit kunci tanpa kod, tiada kehadiran",
            ada and bool(padan) and 0 < int(padan.group(1)) <= baris["saat_kunci"] and turun and mati
            and len(kunci) == 1 and not any(k in (kunci[0][0] or "") for k in kumpul)
            and not [x for x in kehadiran_db(db, sid) if x[1] == emel_b],
            {"teks": teks, "saat_awal": awal, "turun": turun, "butang_mati": mati, "audit_kunci": len(kunci)})
    semak_hasil_tampak(s, pg, "terkunci", label)
    gambar(pg, d, f"{label}-terkunci")
    sink.baca()


def teks_panel(pg: Page, url: str) -> tuple[int | None, str, str]:
    """Open `url`; its HTTP status, its h1 and the text of its main content."""
    r = pg.goto(url, wait_until="networkidle", timeout=120_000)
    return (r.status if r else None), pg.locator("main h1").first.inner_text(), pg.locator("main").inner_text()


def semak_tutup(s, b, opts, a, lang, slug, benih, db, sid, tajuk, emel_c, m, label, d, sink, pg_staf, pg_c, kumpul) -> None:
    """(f) Staf closes; a form left open answers "closed"; the page is then the same panel as for an unknown id."""
    h, hd = m["hadir"]["paparan"], m["hadir"]["daftar"]
    kumpul.update(kod_db(db, sid))
    pg_staf.get_by_role("button", name=h["tutup"], exact=True).click()
    pg_staf.get_by_text(h["tutupSoal"], exact=True).wait_for(timeout=15_000)
    pg_staf.get_by_role("button", name=h["tutupSahkan"], exact=True).click()
    pg_staf.wait_for_function("() => document.querySelector('[data-keadaan]').dataset.keadaan === 'ditutup'", timeout=60_000)
    hantar(pg_c, "0" * baris_sesi(db, sid)["panjang_kod"])
    ada = tunggu_hasil(pg_c, "ditutup")
    teks = teks_hasil(pg_c) if ada else ""
    s.rekod(f"(f) {label} sesi ditutup: borang yang masih terbuka menjawab 'ditutup' dan borang dibuang, tiada kehadiran",
            ada and teks == m["ralat"]["hadir"]["sesiDitutup"] and pg_c.locator(f"{BORANG} input").count() == 0
            and not [x for x in kehadiran_db(db, sid) if x[1] == emel_c],
            {"teks": teks, "kod_tersimpan": len(kod_db(db, sid))})
    sink.baca()
    tutup = teks_panel(pg_c, f"{a.url}/{lang}/o/{slug}/hadir/{sid}")
    html = pg_c.content()
    tiada = teks_panel(pg_c, f"{a.url}/{lang}/o/{slug}/hadir/tiada-sesi-ini")
    lain_org = benih["organisasi"][1]
    lain = next(x["emel"] for x in lain_org["ahli"] if x["peranan"] == "pengguna")
    ctx_l, pg_l = masuk(b, opts, a.url, lang, lain_org["slug"], lain, benih["kataLaluanDemo"])
    org_lain = teks_panel(pg_l, f"{a.url}/{lang}/o/{lain_org['slug']}/hadir/{sid}")
    html += pg_l.content()
    ctx_l.close()
    s.rekod(f"(f) {label} sesi ditutup, id tidak wujud dan sesi organisasi lain: panel 'tidak tersedia' yang sama "
            "(status, tajuk, teks), tanpa tajuk sesi",
            tutup == tiada == org_lain and tutup[1] == hd["tidakTersedia"]["tajuk"]
            and hd["tidakTersedia"]["teks"] in tutup[2] and tajuk not in tutup[2] and tajuk not in html,
            {"status": [tutup[0], tiada[0], org_lain[0]], "h1": tutup[1], "sama": tutup == tiada == org_lain})
    gambar(pg_c, d, f"{label}-tidak-tersedia")


def semak_html(s, sink: Respons, kumpul: set, label: str, kod_html: list[str]) -> None:
    """(h) No kod in the server HTML, nor in any server action response."""
    sink.baca()
    bocor_html = [k for k in kumpul for t in kod_html if mengandungi_kod(t, k)]
    bocor_respons = [k for k in kumpul for t in sink.teks if mengandungi_kod(t, k)]
    s.rekod(f"(h) {label} tiada kod dalam HTML pelayan dan dalam {len(sink.teks)} jawapan tindakan pelayan",
            len(kumpul) >= 2 and len(sink.teks) >= 4 and sink.tak_terbaca == 0 and not bocor_html and not bocor_respons,
            {"kod_diperiksa": len(kumpul), "html": len(kod_html), "jawapan": len(sink.teks),
             "tak_terbaca": sink.tak_terbaca, "bocor": len(bocor_html) + len(bocor_respons)})


def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    org = benih["organisasi"][0]
    slug, db, kata = org["slug"], Path(a.db), benih["kataLaluanDemo"]
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    tajuk = f"{AWALAN}{run}-{label}-daftar"
    lebar = opts.get("viewport", {}).get("width", 0)
    akaun = [x["emel"] for x in org["ahli"] if x["peranan"] == "pengguna"]
    sink, kumpul, ctxs = Respons(), set(), []
    try:
        ctx_s, pg_s = masuk(b, opts, a.url, lang, slug, emel(benih, "staf"), kata)
        ctxs.append(ctx_s)
        sid = buka_sesi(s, pg_s, lang, slug, a.url, m, tajuk, label)
        if sid is None:
            return
        pg_s.wait_for_selector("[data-alamat]", timeout=60_000)
        alamat = pg_s.locator("[data-alamat]").first.inner_text().strip()
        panjang = baris_sesi(db, sid)["panjang_kod"]

        ctx_a, pg_a = masuk(b, opts, a.url, lang, slug, akaun[0], kata)
        ctxs.append(ctx_a)
        sink.pasang(pg_a)
        pg_a2 = semak_masuk(s, ctx_a, pg_a, a, lang, slug, sid, tajuk, m["hadir"], alamat, panjang, label)
        sink.pasang(pg_a2)
        html_awal = ctx_a.request.get(pg_a.url).text()
        semak_susun(s, pg_a, lebar, label, d)
        semak_salah(s, pg_a, db, sid, slug, benih, m, label, d, sink, kumpul)
        masa = semak_betul(s, pg_a, db, sid, slug, akaun[0], m, label, d, sink, kumpul)
        html_akhir = ctx_a.request.get(pg_a.url).text()
        semak_sudah(s, pg_a, pg_a2, db, sid, m, masa, label, d, sink)

        ctx_b, pg_b = masuk(b, opts, a.url, lang, slug, akaun[1], kata)
        ctxs.append(ctx_b)
        sink.pasang(pg_b)
        pg_b.goto(f"{a.url}/{lang}/o/{slug}/hadir/{sid}", wait_until="networkidle", timeout=120_000)
        sedia_borang(pg_b)
        semak_kunci(s, pg_b, db, sid, akaun[1], m, label, d, sink, kumpul)

        ctx_c, pg_c = masuk(b, opts, a.url, lang, slug, akaun[2], kata)
        ctxs.append(ctx_c)
        sink.pasang(pg_c)
        pg_c.goto(f"{a.url}/{lang}/o/{slug}/hadir/{sid}", wait_until="networkidle", timeout=120_000)
        sedia_borang(pg_c)
        html_c = ctx_c.request.get(pg_c.url).text()
        semak_tutup(s, b, opts, a, lang, slug, benih, db, sid, tajuk, akaun[2], m, label, d, sink, pg_s, pg_c, kumpul)
        semak_html(s, sink, kumpul, label, [html_awal, html_akhir, html_c])
    finally:
        for c in ctxs:
            c.close()


def main() -> int:
    return jalan_suite(__doc__, bersihkan, muka_biasa, semak_muka)


if __name__ == "__main__":
    sys.exit(main())

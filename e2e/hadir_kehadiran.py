#!/usr/bin/env python3
"""Attendance page of one sesi, manual mark and undo (task 25, R5 R7 R10 R11) — WebKit.

Faces: iPhone 13 (ms), 320x640 (en), 1440x900 (ms). Per face, each check is printed as LULUS/GAGAL with measurements:
  (a) staf (the opener) opens an `e2e-` sesi through the form and goes to `/sesi/<id>`: the expected rows equal the
      `jangkaan` rows of the database (count and names) and the count reads "0 daripada y";
  (b) staf marks the first expected person by hand: the row shows the manual flag with the staf's name, the database row has
      `manual = 1` and `ditanda_oleh` = the staf, one `kehadiran.manual` audit entry, the count reads "1 daripada y";
  (c) staf adds one member from the select as an extra: it appears under Extras, "+1 tambahan", x unchanged, `dijangka = 0`;
  (d) undo of the manual mark: Escape on the question changes nothing; then two taps remove the row, one
      `kehadiran.batalManual` audit entry, the row is back to "not present" with its mark button;
  (e) a self check-in row (`manual = 0`, inserted directly) has no undo control and no mark control;
  (f) a second staf (not the opener) sees the names but no mark, undo, add or close control and no projector link; a
      pengguna gets the refusal panel and no name of another person in the HTML;
  (g) close in two steps on this page: the state badge reads closed, the manual-mark controls and the note about
      `hariTandaManual` days are still there, the projector link is gone;
  (h) layout: scrollWidth <= clientWidth in every state (also after scrolling to the end and with the undo question open),
      every button, select and link >= 44 px tall, at 1440 the main content is <= 960 px wide.
Screenshots of (b)/(c) and (g) go to --gambar. Waits are by conditions, never fixed sleeps. Every sesi this script creates
(title prefix `e2e-`) is deleted at the end and on SIGTERM, with its jangkaan, kod, kehadiran, cubaan and audit rows
(also the audit rows of an undone mark, found by `butiran.sesiId`).

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_kehadiran.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB; screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR. Accounts and password
come from packages/teras/benih.json (first organisation); texts from apps/hadir/mesej/<lang>.json.
"""

from __future__ import annotations

import re
import sys
import time
import uuid
from pathlib import Path

from playwright.sync_api import Page, expect

from hadir_asas import buka_sesi, jalan_suite, muka_biasa, sambung
from hadir_layout import AKAR, Semakan, baca_json
from hadir_sesi import AWALAN, UKUR_JS, bersihkan, emel, masuk

TAMAT = 60_000

# The first expected row, every button is hydrated once one of the buttons carries React's props.
HIDRAT_JS = ("() => { const b = document.querySelector('main [data-baris] button'); "
             "return !!b && Object.keys(b).some(k => k.startsWith('__react')); }")
LEBAR_MAIN_JS = "() => document.querySelector('main').getBoundingClientRect().width"
ULUR_JS = "() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })"


def nama_jangkaan(db: Path, sid: str) -> list[str]:
    with sambung(db) as c:
        return sorted(r[0] for r in c.execute(
            "SELECT p.name FROM jangkaan j JOIN pengguna p ON p.id = j.pengguna_id WHERE j.sesi_id = ?", (sid,)))


def baris_kehadiran(db: Path, sid: str, pengguna_id: str) -> dict | None:
    with sambung(db) as c:
        r = c.execute("SELECT status, manual, ditanda_oleh, dijangka, pada FROM kehadiran "
                      "WHERE sesi_id = ? AND pengguna_id = ?", (sid, pengguna_id)).fetchone()
    return None if r is None else {"status": r[0], "manual": r[1], "ditanda_oleh": r[2], "dijangka": r[3], "pada": r[4]}


def bil_audit(db: Path, sid: str, tindakan: str) -> int:
    with sambung(db) as c:
        return c.execute("SELECT count(*) FROM audit WHERE tindakan = ? AND "
                         "CASE WHEN json_valid(butiran) THEN json_extract(butiran, '$.sesiId') END = ?",
                         (tindakan, sid)).fetchone()[0]


def id_dan_nama(db: Path, emel_akaun: str) -> tuple[str, str]:
    with sambung(db) as c:
        return c.execute("SELECT id, name FROM pengguna WHERE email = ?", (emel_akaun,)).fetchone()


def status_sesi(db: Path, sid: str) -> str:
    with sambung(db) as c:
        return c.execute("SELECT status FROM sesi_hadir WHERE id = ?", (sid,)).fetchone()[0]


def sisip_daftar_sendiri(db: Path, sid: str, pengguna_id: str) -> None:
    """A check-in made by the person (manual = 0), inserted as the check-in service would."""
    with sambung(db) as c:
        org = c.execute("SELECT organisasi_id FROM sesi_hadir WHERE id = ?", (sid,)).fetchone()[0]
        c.execute("INSERT INTO kehadiran (id, organisasi_id, sesi_id, pengguna_id, status, pada, dijangka, manual, ditanda_oleh) "
                  "VALUES (?, ?, ?, ?, 'hadir', ?, 1, 0, NULL)",
                  (f"e2e-{uuid.uuid4()}", org, sid, pengguna_id, int(time.time() * 1000)))
        c.commit()


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-kehadiran-{nama}.png"))


def kiraan_teks(k: dict, x: int, y: int) -> str:
    return k["kiraan"].replace("{hadir}", str(x)).replace("{dijangka}", str(y))


def muat(pg: Page, url: str, tunggu_butang: bool) -> None:
    pg.goto(url, wait_until="networkidle", timeout=120_000)
    pg.wait_for_selector("main h1", timeout=TAMAT)
    if tunggu_butang:
        pg.wait_for_function(HIDRAT_JS, timeout=TAMAT)


def semak_susun(s: Semakan, pg: Page, lebar: int, label: str, apa: str) -> None:
    """(h) No overflow (also after scrolling to the end), every control >= 44 px, content <= 960 px at 1440."""
    u = pg.evaluate(UKUR_JS)
    pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)")
    selepas = pg.evaluate(ULUR_JS)
    ok = u["sw"] <= u["cw"] and selepas["sw"] <= selepas["cw"] and not u["kecil"]
    lebar_main = pg.evaluate(LEBAR_MAIN_JS)
    if lebar >= 1024:
        ok = ok and lebar_main <= 960.5
    pg.evaluate("() => window.scrollTo(0, 0)")
    s.rekod(f"(h) {label} {apa}: tiada limpahan (juga selepas tatal), sentuh >= 44 px"
            + (", kandungan <= 960 px" if lebar >= 1024 else ""), ok,
            {"sw_cw": [u["sw"], u["cw"]], "selepas_tatal": [selepas["sw"], selepas["cw"]], "kecil": u["kecil"],
             "lebar_main": round(lebar_main, 1)})


def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    url, slug, db = a.url, benih["organisasi"][0]["slug"], Path(a.db)
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    k = m["hadir"]["kehadiran"]
    kata = benih["kataLaluanDemo"]
    lebar = opts.get("viewport", {}).get("width", 0)
    tajuk = f"{AWALAN}{run}-{label}-kehadiran"
    staf_id, staf_nama = id_dan_nama(db, emel(benih, "staf"))

    ctx, pg = masuk(b, opts, url, lang, slug, emel(benih, "staf"), kata)
    sid = buka_sesi(s, pg, lang, slug, url, m, tajuk, label, tanda="k")
    if sid is None:
        ctx.close()
        return
    halaman = f"{url}/{lang}/o/{slug}/sesi/{sid}"
    muat(pg, halaman, True)
    xy = pg.locator('[data-lajur="kiraan-xy"]')

    # (a) the expected rows are the jangkaan rows of the database; the count reads "0 daripada y".
    nama_db = nama_jangkaan(db, sid)
    y = len(nama_db)
    baris = pg.locator('[data-senarai="dijangka"] > li')
    nama_halaman = sorted(t.strip() for t in pg.locator('[data-senarai="dijangka"] [data-lajur="nama"]').all_inner_texts())
    s.rekod(f"(a) {label} baris dijangka = baris jangkaan pangkalan data (bilangan dan nama), kiraan '0 daripada y'",
            y >= 2 and baris.count() == y and nama_halaman == nama_db and kiraan_teks(k, 0, y) in xy.inner_text(),
            {"y_db": y, "baris": baris.count(), "sama_nama": nama_halaman == nama_db, "kiraan": xy.inner_text()})
    semak_susun(s, pg, lebar, label, "halaman asal")
    if y < 2:
        ctx.close()
        return

    # (b) mark the first expected person by hand.
    pertama = baris.first
    id_pertama = pertama.get_attribute("data-baris")
    nama_pertama = pertama.locator('[data-lajur="nama"]').inner_text().strip()
    pertama.get_by_role("button", name=k["tanda"], exact=True).click()
    expect(pertama).not_to_have_attribute("data-status", "tidakHadir", timeout=TAMAT)
    expect(xy).to_contain_text(kiraan_teks(k, 1, y), timeout=TAMAT)
    bendera = pertama.locator('[data-lajur="manual"]').inner_text().strip()
    db_baris = baris_kehadiran(db, sid, id_pertama)
    hasil = pg.locator('[data-hasil="dijangka"]').inner_text().strip()
    s.rekod(f"(b) {label} tanda manual: bendera dengan nama staf, manual=1, ditanda_oleh=staf, satu audit, kiraan '1 daripada y'",
            bendera == k["manual"].replace("{nama}", staf_nama) and db_baris is not None and db_baris["manual"] == 1
            and db_baris["ditanda_oleh"] == staf_id and bil_audit(db, sid, "kehadiran.manual") == 1
            and hasil == k["berjaya"].replace("{nama}", nama_pertama),
            {"bendera": bendera, "baris_db": db_baris, "audit": bil_audit(db, sid, "kehadiran.manual"), "hasil": hasil})

    # (c) add an extra from the select.
    pg.get_by_label(k["tambahLabel"], exact=True).select_option(index=1)
    nama_tambahan = pg.locator("#tambah-calon option:checked").inner_text().strip()
    id_tambahan = pg.locator("#tambah-calon").evaluate("e => e.value")
    pg.get_by_role("button", name=k["tambah"], exact=True).click()
    ekstra = pg.locator('[data-senarai="tambahan"] > li')
    expect(ekstra).to_have_count(1, timeout=TAMAT)
    tambahan_teks = pg.locator('[data-lajur="kiraan-tambahan"]')
    expect(tambahan_teks).to_have_text(k["tambahanKiraan"].replace("{tambahan}", "1"), timeout=TAMAT)
    db_ekstra = baris_kehadiran(db, sid, id_tambahan)
    s.rekod(f"(c) {label} tambahan dari pilihan: di bawah Tambahan, '+1 tambahan', x kekal, dijangka=0, manual=1",
            ekstra.first.locator('[data-lajur="nama"]').inner_text().strip() == nama_tambahan
            and kiraan_teks(k, 1, y) in xy.inner_text() and db_ekstra is not None and db_ekstra["dijangka"] == 0
            and db_ekstra["manual"] == 1 and baris.count() == y,
            {"nama": nama_tambahan, "kiraan": xy.inner_text(), "baris_db": db_ekstra, "baris_dijangka": baris.count()})
    gambar(pg, d, f"{label}-tanda-tambah")

    # (d) undo: Escape cancels the question; two taps remove the mark.
    pertama.get_by_role("button", name=k["batal"], exact=True).click()
    soal = pertama.get_by_text(k["batalSoal"].replace("{nama}", nama_pertama), exact=True)
    soal.wait_for(timeout=TAMAT)
    semak_susun(s, pg, lebar, label, "soalan batal terbuka")
    pg.keyboard.press("Escape")
    soal.wait_for(state="detached", timeout=TAMAT)
    masih = baris_kehadiran(db, sid, id_pertama) is not None
    pertama.get_by_role("button", name=k["batal"], exact=True).click()
    pertama.get_by_role("button", name=k["batalSahkan"], exact=True).click()
    expect(pertama).to_have_attribute("data-status", "tidakHadir", timeout=TAMAT)
    expect(xy).to_contain_text(kiraan_teks(k, 0, y), timeout=TAMAT)
    s.rekod(f"(d) {label} batal tanda: Escape tidak mengubah apa-apa; dua ketukan memadam baris, satu audit batalManual, baris kembali 'tidak hadir'",
            masih and baris_kehadiran(db, sid, id_pertama) is None and bil_audit(db, sid, "kehadiran.batalManual") == 1
            and pertama.get_by_role("button", name=k["tanda"], exact=True).count() == 1
            and pertama.locator('[data-lajur="status"]').inner_text().strip() == k["tidakHadir"],
            {"escape_kekalkan": masih, "baris_db": baris_kehadiran(db, sid, id_pertama),
             "audit_batal": bil_audit(db, sid, "kehadiran.batalManual"),
             "status": pertama.locator('[data-lajur="status"]').inner_text().strip()})

    # (e) a self check-in has no undo and no mark control.
    id_kedua = baris.nth(1).get_attribute("data-baris")
    sisip_daftar_sendiri(db, sid, id_kedua)
    muat(pg, halaman, True)
    kedua = pg.locator(f'[data-baris="{id_kedua}"]')
    s.rekod(f"(e) {label} daftar sendiri (manual=0): tiada kawalan batal atau tanda pada baris itu",
            kedua.locator("button").count() == 0 and kedua.locator('[data-lajur="manual"]').count() == 0
            and kedua.get_attribute("data-status") == "hadir",
            {"butang": kedua.locator("button").count(), "status": kedua.get_attribute("data-status")})
    gambar(pg, d, f"{label}-daftar-sendiri")

    # (f) another staf sees names but no controls; a pengguna is refused.
    ctx2, pg2 = masuk(b, opts, url, lang, slug, next(x["emel"] for x in benih["organisasi"][0]["ahli"]
                                                    if x["nama"] == "Staf Cempaka 2"), kata)
    muat(pg2, halaman, False)
    nama2 = sorted(t.strip() for t in pg2.locator('[data-senarai="dijangka"] [data-lajur="nama"]').all_inner_texts())
    s.rekod(f"(f) {label} staf lain: nampak nama, tiada butang/pilihan/pautan paparan/tutup",
            nama2 == nama_db and pg2.locator("main button").count() == 0 and pg2.locator("main select").count() == 0
            and pg2.locator('main a[href$="/paparan"]').count() == 0 and pg2.locator("[data-tutup]").count() == 0,
            {"nama_sama": nama2 == nama_db, "butang": pg2.locator("main button").count(),
             "pilihan": pg2.locator("main select").count(), "pautan_paparan": pg2.locator('main a[href$="/paparan"]').count()})
    ctx2.close()
    emel_p = emel(benih, "pengguna")
    id_p, nama_p = id_dan_nama(db, emel_p)
    ctx3, pg3 = masuk(b, opts, url, lang, slug, emel_p, kata)
    muat(pg3, halaman, False)
    html = ctx3.request.get(halaman).text() + pg3.content()
    lain = [n for n in nama_db + [nama_tambahan] if n != nama_p and n in html]
    panel = pg3.get_by_role("heading", level=1, name=m["hadir"]["tiadaIzin"]["tajuk"], exact=True).count()
    s.rekod(f"(f) {label} pengguna: panel tolak, tiada nama orang lain dalam HTML, tiada baris",
            panel == 1 and not lain and pg3.locator("[data-baris]").count() == 0,
            {"panel": panel, "nama_bocor": lain, "baris": pg3.locator("[data-baris]").count()})
    semak_susun(s, pg3, lebar, label, "panel tolak")
    ctx3.close()

    # (g) close in two steps on this page; the manual-mark controls and the note stay.
    muat(pg, halaman, True)
    pg.get_by_role("button", name=m["hadir"]["paparan"]["tutup"], exact=True).click()
    pg.get_by_text(m["hadir"]["paparan"]["tutupSoal"], exact=True).wait_for(timeout=TAMAT)
    sebelum = status_sesi(db, sid)
    pg.get_by_role("button", name=m["hadir"]["paparan"]["tutupSahkan"], exact=True).click()
    lencana = pg.locator('[data-lajur="keadaan"]')
    expect(lencana).to_have_text(m["status"]["hadir"]["ditutup"], timeout=TAMAT)
    nota = pg.locator("[data-nota]")
    expect(nota).to_be_visible(timeout=TAMAT)
    padanan = re.fullmatch(re.escape(k["nota"]).replace(re.escape("{hari}"), r"\d+"), nota.inner_text().strip())
    butang_tanda = pg.locator("main [data-baris]").get_by_role("button", name=k["tanda"], exact=True).count()
    s.rekod(f"(g) {label} tutup dua langkah di halaman ini: lencana ditutup, kawalan tanda manual dan nota kekal, tiada pautan paparan",
            sebelum == "dibuka" and status_sesi(db, sid) == "ditutup" and padanan is not None and butang_tanda >= 1
            and pg.locator("[data-tutup]").count() == 0 and pg.locator('main a[href$="/paparan"]').count() == 0
            and pg.locator('[data-lajur="kiraan-xy"]').inner_text().find(kiraan_teks(k, 1, y)) >= 0,
            {"sebelum": sebelum, "selepas": status_sesi(db, sid), "nota": nota.inner_text().strip(),
             "butang_tanda": butang_tanda, "kiraan": pg.locator('[data-lajur="kiraan-xy"]').inner_text()})
    gambar(pg, d, f"{label}-ditutup")
    semak_susun(s, pg, lebar, label, "sesi ditutup")
    ctx.close()


def main() -> int:
    return jalan_suite(__doc__, bersihkan, muka_biasa, semak_muka)


if __name__ == "__main__":
    sys.exit(main())

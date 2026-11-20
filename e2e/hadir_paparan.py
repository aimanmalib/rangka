#!/usr/bin/env python3
"""Projector page and polling endpoint of Hadir (task 20, R6 R9 R14, P18) — WebKit.

Faces: iPhone 13 (ms), 320x640 (en), 1440x900 (ms). Per face, each check is printed as LULUS/GAGAL with measurements:
  (a) staf opens an `e2e-` sesi through the form and lands on its projector page (…/sesi/<id>/paparan), h1 = the title;
  (b) the server HTML of the page (fetched with the signed-in request context, no JavaScript) holds NO kod of the sesi
      (every row of `kod_tetingkap` is searched), while the rendered page shows a kod of `panjang_kod` digits that is one
      of the stored codes;
  (c) the denyut response is 200 with `Cache-Control: no-store` and the kod; signed out it is 401; the pengguna of the OTHER
      organisation on THIS organisation's URL is 403; asking its own organisation's URL with this sesi id it is 403 with a
      body byte-identical to an unknown id (a pengguna is refused before any sesi is read); a staf of the other organisation
      asking its own URL with this sesi id gets 404, body byte-identical to an unknown id on this organisation; every
      response `no-store`, no kod in any body;
  (d) the QR drawn in the page decodes (jsQR) to exactly `<origin>/o/<slug>/hadir/<id>`: no query, no fragment, no kod,
      and the same URL is printed as text;
  (e) a failed poll (the denyut URL aborted): within one polling interval + one code window the kod is hidden, the
      not-current text shows and the count is unchanged; un-routed, the kod returns;
  (f) `prefers-reduced-motion: reduce`: the bar's computed transition-duration is 0s (and it is not 0s without it);
  (g) staf presses close: the first press changes nothing, the second closes; the closed text and the final count show,
      no kod element, the control is gone, polling stops, the stored codes are erased and a later denyut call returns
      no kod;
  (h) no horizontal overflow, the kod on one line inside its box; at 1440 the kod's font-size is the largest on the page,
      the QR is beside the main column, and at the phone widths the QR is below the kod;
  (i) no name of a member of the organisation appears in the main content of the page;
  (j) R10 "own": a second staf of the same organisation opening the first staf's projector URL sees the refusal panel
      (no QR, no kod element, no overflow); its denyut call is 403, no-store, no kod; the sesi list row does not link to
      /paparan; a pengguna opening `sesi/baharu` sees the refusal panel, no form input, no overflow;
  (k) no stored kod (every row of `kod_tetingkap`) in any URL: every request the staf page made since the sesi was opened
      (after at least one more poll with the kod on screen), `page.url`, every href/src/action/formaction/data-* value in
      the DOM and the decoded QR text; the counts are printed.
Every sesi this script creates (title prefix `e2e-`) is deleted at the end and on SIGTERM, with its jangkaan, kod,
kehadiran, cubaan and audit rows. Sesi left by an earlier aborted run are removed first.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_paparan.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB; screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR. Accounts and password
come from packages/teras/benih.json (first organisation; the second is "the other one"); texts from
apps/hadir/mesej/<lang>.json; the redraw interval from apps/hadir/konfig.json. jsQR is the vendored devDependency of Tempah.
"""

from __future__ import annotations

import argparse
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import BrowserContext, Page

from hadir_asas import (
    ADA_KOD_JS,
    PerekamUrl,
    baris_sesi,
    buka_sesi,
    jalan_suite,
    kod_db,
    mengandungi_kod,
    muka_biasa,
    sambung,
)
from hadir_layout import AKAR, Semakan, baca_json, bulat
from hadir_sesi import AWALAN, bersihkan, emel, masuk
from tempah_qr import dekod

# Everything the layout checks need, measured in the browser.
UKUR_JS = """() => {
  const kod = document.querySelector('[data-kod]');
  const fs = e => parseFloat(getComputedStyle(e).fontSize);
  let maks = 0, siapa = '';
  for (const e of document.querySelectorAll('body *')) {
    if (e === kod) continue;
    const ada = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim() !== '');
    if (ada && fs(e) > maks) { maks = fs(e); siapa = e.tagName + ':' + e.textContent.trim().slice(0, 24); }
  }
  const r = e => e ? e.getBoundingClientRect() : null;
  const utama = r(document.querySelector('main section'));
  const qr = r(document.querySelector('main svg[role=img]'));
  const k = r(kod);
  return {
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    kodFs: kod ? fs(kod) : null, kodTinggi: k ? k.height : null, kodLebarIsi: kod ? kod.scrollWidth : null,
    kodLebarKotak: kod ? kod.clientWidth : null, lainMaks: maks, lainSiapa: siapa,
    qrBawahKod: qr && k ? qr.top >= k.bottom - 1 : null,
    qrDiSisi: qr && utama ? qr.left >= utama.right - 1 : null,
  };
}"""

TRANSISI_JS = "() => getComputedStyle(document.querySelector('[data-bar-isi]')).transitionDuration"


def nama_ahli(db: Path, slug: str) -> list[str]:
    with sambung(db) as c:
        return [r[0] for r in c.execute(
            "SELECT p.name FROM pengguna p JOIN ahli a ON a.pengguna_id = p.id "
            "WHERE a.organisasi_id = (SELECT id FROM organisasi WHERE slug = ?)", (slug,))]


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-paparan-{nama}.png"))


def ungkapan_kiraan(mesej: str) -> re.Pattern:
    return re.compile(re.escape(mesej).replace(re.escape("{hadir}"), r"\d+").replace(re.escape("{dijangka}"), r"\d+"))


def semak_html_dan_kod(s, ctx: BrowserContext, pg: Page, db: Path, sid: str, halaman: str, label: str) -> str:
    """(b) No kod in the server HTML; a kod of the right length is rendered and is a stored one. Returns the shown kod."""
    pg.wait_for_function(ADA_KOD_JS, arg=baris_sesi(db, sid)["panjang_kod"], timeout=60_000)
    tunjuk = pg.locator("[data-kod]").first.inner_text().strip()
    simpan = kod_db(db, sid)
    html = ctx.request.get(halaman).text()
    bocor = [k for k in simpan if mengandungi_kod(html, k)]
    s.rekod(f"(b) {label} HTML pelayan tiada kod; halaman dilukis menunjukkan kod {len(tunjuk)} digit yang tersimpan",
            not bocor and len(simpan) >= 1 and tunjuk in simpan and tunjuk.isdigit()
            and len(tunjuk) == baris_sesi(db, sid)["panjang_kod"],
            {"kod_tersimpan": len(simpan), "bocor_dalam_html": len(bocor), "panjang_html": len(html),
             "digit_dipaparkan": len(tunjuk), "dipaparkan_ialah_tersimpan": tunjuk in simpan})
    return tunjuk


def semak_denyut(s, b, opts, ctx, a, benih, lang, slug, lain, sid, label: str) -> int:
    """(c) The endpoint: headers, and no kod for a stranger. Returns `saatDenyut` from the payload."""
    url = f"{a.url}/{lang}/o/{slug}/sesi/{sid}/paparan/denyut"
    r = ctx.request.get(url)
    j = r.json() if r.ok else {}
    adil = r.status == 200 and r.headers.get("cache-control") == "no-store" and re.fullmatch(r"[0-9]+", j.get("kod", ""))
    s.rekod(f"(c) {label} denyut sebagai staf: 200, Cache-Control: no-store, ada kod", bool(adil),
            {"status": r.status, "cache_control": r.headers.get("cache-control"), "kunci": sorted(j.keys())})
    kod = j.get("kod", "\0")

    tanpa = b.new_context(**opts)
    r2 = tanpa.request.get(url)
    t2 = r2.text()
    tanpa.close()
    kata = benih["kataLaluanDemo"]
    lain_url = f"{a.url}/{lang}/o/{lain['slug']}/sesi"
    # The pengguna of the other organisation: not a member here (403); on its own URL refused before any sesi is read.
    ctx_lain, _pg = masuk(b, opts, a.url, lang, lain["slug"], lain["emel"], kata)
    r3 = ctx_lain.request.get(url)
    t3 = r3.text()
    r4 = ctx_lain.request.get(f"{lain_url}/{sid}/paparan/denyut")
    t4 = r4.text()
    r4b = ctx_lain.request.get(f"{lain_url}/tiada-sesi-ini/paparan/denyut")
    t4b = r4b.text()
    ctx_lain.close()
    # A staf of the other organisation: allowed to ask, so this sesi id must look like an unknown id.
    ctx_staf, _pg = masuk(b, opts, a.url, lang, lain["slug"], lain["emel_staf"], kata)
    r6 = ctx_staf.request.get(f"{lain_url}/{sid}/paparan/denyut")
    t6 = r6.text()
    ctx_staf.close()
    r5 = ctx.request.get(f"{a.url}/{lang}/o/{slug}/sesi/tiada-sesi-ini/paparan/denyut")
    t5 = r5.text()
    semua = (r2, r3, r4, r4b, r5, r6)
    ok = (r2.status == 401 and r3.status == 403 and r4.status == 403 and r4b.status == 403 and t4 == t4b
          and r5.status == 404 and r6.status == 404 and t6 == t5
          and all(x.headers.get("cache-control") == "no-store" for x in semua)
          and not any(kod in t or '"kod"' in t for t in (t2, t3, t4, t4b, t5, t6)))
    s.rekod(f"(c) {label} denyut: log keluar 401; pengguna org lain 403 pada URL ini; pada URL sendiri 403 dengan badan sama "
            "seperti id tiada; staf org lain 404 dengan badan sama seperti id tiada; semuanya no-store dan tanpa kod", ok,
            {"keluar": r2.status, "org_lain": r3.status, "sesi_org_lain": r4.status, "sesi_tiada_pengguna": r4b.status,
             "badan_pengguna_sama": t4 == t4b, "sesi_org_lain_staf": r6.status, "sesi_tiada": r5.status,
             "badan_staf_sama": t6 == t5})
    return int(j.get("saatDenyut", 3))


def semak_qr(s, pg: Page, a, slug: str, sid: str, kod: str, label: str) -> None:
    """(d) The QR drawn in the page decodes to the check-in URL, and the URL is printed under it."""
    jangka = f"{(a.asas or a.url).rstrip('/')}/o/{slug}/hadir/{sid}"
    d = dekod(pg)
    u = urlparse(d.get("teks") or "")
    teks_halaman = pg.locator("[data-alamat]").first.inner_text().strip()
    s.rekod(f"(d) {label} QR didekod = URL tanda hadir, tanpa query/fragmen/kod, URL tercetak sama",
            d.get("teks") == jangka and u.query == "" and u.fragment == "" and kod not in (d.get("teks") or "")
            and teks_halaman == jangka,
            {"dekod": d.get("teks"), "jangka": jangka, "tercetak": teks_halaman, "lebar": round(d.get("lebar", 0), 1)})


def semak_gagal_poll(s, pg: Page, db: Path, sid: str, m: dict, selang: int, label: str) -> None:
    """(e) Abort the polling URL: the kod is hidden, text says not current, the count stays; un-route: the kod returns."""
    h = m["hadir"]["paparan"]
    panjang = baris_sesi(db, sid)
    tunggu = (selang + panjang["saat_putaran"] + 5) * 1000
    kiraan_dulu = pg.locator("[data-kiraan]").first.inner_text()
    pg.route("**/paparan/denyut", lambda r: r.abort())
    try:
        pg.wait_for_function("() => !document.querySelector('[data-kod]') && "
                             "document.querySelector('[data-keadaan]').dataset.keadaan === 'tidakTerkini'", timeout=tunggu)
        berhenti = True
    except Exception:
        berhenti = False
    status = pg.locator("[data-status]").first.inner_text()
    kiraan_kini = pg.locator("[data-kiraan]").first.inner_text()
    s.rekod(f"(e) {label} poll gagal: kod disembunyikan, teks 'tidak terkini', kiraan kekal",
            berhenti and m["status"]["hadir"]["tidakTerkini"] in status and h["tidakTerkiniTeks"] in status
            and kiraan_kini == kiraan_dulu,
            {"disembunyi": berhenti, "kiraan": [kiraan_dulu, kiraan_kini], "teks": status.replace("\n", " ")[:90]})
    pg.unroute("**/paparan/denyut")
    try:
        pg.wait_for_function(ADA_KOD_JS, arg=panjang["panjang_kod"], timeout=tunggu)
        pulih = True
    except Exception:
        pulih = False
    s.rekod(f"(e) {label} poll dipulihkan: kod kembali", pulih, {"pulih": pulih})


def semak_gerak(s, b, opts, a, benih, lang, slug, sid, pg_biasa: Page, label: str) -> None:
    """(f) Reduced motion: the bar has no transition; without it, it does."""
    biasa = pg_biasa.evaluate(TRANSISI_JS)
    ctx, pg = masuk(b, {**opts, "reduced_motion": "reduce"}, a.url, lang, slug, emel(benih, "staf"), benih["kataLaluanDemo"])
    pg.goto(f"{a.url}/{lang}/o/{slug}/sesi/{sid}/paparan", wait_until="networkidle", timeout=120_000)
    pg.wait_for_selector("[data-bar-isi]", timeout=60_000)
    kurang = pg.evaluate(TRANSISI_JS)
    ctx.close()
    s.rekod(f"(f) {label} reduced-motion: transition-duration bar 0s, tanpa reduced-motion bukan 0s",
            kurang == "0s" and biasa != "0s", {"reduce": kurang, "biasa": biasa})


def semak_susun(s, pg: Page, lebar: int, label: str, d: Path | None) -> None:
    """(h) Overflow, one line, largest element, and where the QR sits."""
    # At a window edge the board shows "waiting for a new code" (no kod element) until the next poll: measure the kod
    # once it is on screen again, not at an arbitrary instant.
    pg.locator("[data-kod]").first.wait_for(timeout=60_000)
    u = pg.evaluate(UKUR_JS)
    satu_baris = u["kodTinggi"] is not None and u["kodTinggi"] <= 1.5 * u["kodFs"] and u["kodLebarIsi"] <= u["kodLebarKotak"] + 1
    lulus = u["sw"] <= u["cw"] and satu_baris
    if lebar >= 1024:
        lulus = lulus and u["kodFs"] > u["lainMaks"] and bool(u["qrDiSisi"])
    else:
        lulus = lulus and bool(u["qrBawahKod"])
    s.rekod(f"(h) {label} tiada limpahan, kod satu baris; " + ("kod elemen terbesar, QR di sisi" if lebar >= 1024
            else "QR di bawah kod"), lulus, bulat(u))
    gambar(pg, d, f"{label}-kod")


def semak_nama(s, pg: Page, db: Path, slug: str, label: str) -> None:
    """(i) No member name in the page content. The shell may name the signed-in user: that is counted apart."""
    nama = [n for n in nama_ahli(db, slug) if n.strip()]
    utama = pg.inner_text("main")
    bahagian_main = [n for n in nama if n in utama]
    badan = [n for n in nama if n in pg.inner_text("body")]
    s.rekod(f"(i) {label} tiada nama ahli dalam kandungan halaman", not bahagian_main and len(nama) >= 1,
            {"nama_diperiksa": len(nama), "dalam_main": bahagian_main, "dalam_badan(cangkerang)": badan})


def semak_milik(s, b, opts, a, benih, lang, slug, sid, db: Path, m: dict, tajuk: str, lebar: int, label: str,
                d: Path | None) -> None:
    """(j) R10 "own": another staf of the organisation, and a pengguna, are refused where the role has no right."""
    kata = benih["kataLaluanDemo"]
    tolak = m["hadir"]["tiadaIzin"]["tajuk"]
    staf2 = next(x["emel"] for x in benih["organisasi"][0]["ahli"] if x["nama"] == "Staf Cempaka 2")
    ctx, pg = masuk(b, opts, a.url, lang, slug, staf2, kata)
    pg.goto(f"{a.url}/{lang}/o/{slug}/sesi/{sid}/paparan", wait_until="networkidle", timeout=120_000)
    panel = pg.get_by_role("heading", level=1, name=tolak, exact=True).count()
    qr = pg.locator("main svg[role=img]").count()
    ada_kod = pg.locator("[data-kod]").count()
    sw, cw = pg.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
    gambar(pg, d, f"{label}-tolak-paparan")
    r = ctx.request.get(f"{a.url}/{lang}/o/{slug}/sesi/{sid}/paparan/denyut")
    teks = r.text()
    bocor = [k for k in kod_db(db, sid) if mengandungi_kod(teks, k)]
    pg.goto(f"{a.url}/{lang}/o/{slug}", wait_until="networkidle", timeout=120_000)
    baris = pg.locator(f'ul[aria-label="{m["hadir"]["senarai"]["labelSenarai"]}"] > li').filter(has_text=tajuk)
    pautan = [h or "" for h in baris.locator("a").evaluate_all("els => els.map(e => e.getAttribute('href'))")]
    bil_baris = baris.count()
    ctx.close()
    s.rekod(f"(j) {label} staf lain (bukan pembuka): panel tolak, tiada QR/kod, tiada limpahan; denyut 403 no-store tanpa kod; "
            "baris senarai tiada pautan /paparan",
            panel == 1 and qr == 0 and ada_kod == 0 and sw <= cw and r.status == 403
            and r.headers.get("cache-control") == "no-store" and '"kod"' not in teks and not bocor
            and bil_baris == 1 and not any("/paparan" in h for h in pautan),
            {"h1_tolak": panel, "qr": qr, "elemen_kod": ada_kod, "sw_cw": [sw, cw], "denyut": r.status,
             "cache_control": r.headers.get("cache-control"), "baris": bil_baris, "pautan_baris": pautan})
    ctx, pg = masuk(b, opts, a.url, lang, slug, emel(benih, "pengguna"), kata)
    pg.goto(f"{a.url}/{lang}/o/{slug}/sesi/baharu", wait_until="networkidle", timeout=120_000)
    panel = pg.get_by_role("heading", level=1, name=tolak, exact=True).count()
    medan = pg.locator("main input").count()
    sw, cw = pg.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
    gambar(pg, d, f"{label}-tolak-baharu")
    ctx.close()
    s.rekod(f"(j) {label} pengguna buka sesi/baharu: panel tolak, tiada medan borang, tiada limpahan",
            panel == 1 and medan == 0 and sw <= cw, {"h1_tolak": panel, "input": medan, "sw_cw": [sw, cw]})


def semak_tutup(s, pg: Page, ctx: BrowserContext, db: Path, a, lang, slug, sid, m: dict, selang: int, segar: int,
                label: str, d: Path | None) -> None:
    """(g) Two-step close from the projector, then the closed state and polling stops."""
    h = m["hadir"]["paparan"]
    kiraan = ungkapan_kiraan(h["kiraan"])
    pg.get_by_role("button", name=h["tutup"], exact=True).click()
    pg.get_by_text(h["tutupSoal"], exact=True).wait_for(timeout=15_000)
    sebelum = baris_sesi(db, sid)["status"]
    pg.get_by_role("button", name=h["tutupSahkan"], exact=True).click()
    pg.wait_for_function("() => document.querySelector('[data-keadaan]').dataset.keadaan === 'ditutup'", timeout=60_000)
    status = pg.locator("[data-status]").first.inner_text()
    utama = pg.inner_text("main")
    padanan_kiraan = kiraan.search(utama)
    hasil_db = baris_sesi(db, sid)["status"]
    s.rekod(f"(g) {label} tutup dua langkah: langkah pertama tidak menutup; kemudian teks tutup + kiraan akhir, tiada kod",
            sebelum == "dibuka" and hasil_db == "ditutup" and h["ditutupTajuk"] in status and h["ditutupTeks"] in status
            and pg.locator("[data-kod]").count() == 0 and padanan_kiraan is not None
            and pg.get_by_role("button", name=h["tutup"], exact=True).count() == 0,
            {"status_sebelum": sebelum, "status_selepas": hasil_db, "ada_kod": pg.locator("[data-kod]").count(),
             "kiraan": padanan_kiraan[0] if padanan_kiraan else None})
    gambar(pg, d, f"{label}-ditutup")
    # Polling stops: no request to the endpoint for one polling interval and one redraw tick.
    permintaan: list[str] = []
    pg.on("request", lambda r: permintaan.append(r.url) if r.url.endswith("/paparan/denyut") else None)
    pg.wait_for_timeout(selang * 1000 + segar)
    r = ctx.request.get(f"{a.url}/{lang}/o/{slug}/sesi/{sid}/paparan/denyut")
    j = r.json()
    s.rekod(f"(g) {label} selepas tutup: tiada poll lagi, kod tersimpan dipadam, denyut tanpa kod",
            not permintaan and kod_db(db, sid) == [] and j.get("keadaan") == "ditutup" and "kod" not in j,
            {"poll_selepas_tutup": len(permintaan), "kod_tersimpan": len(kod_db(db, sid)), "keadaan": j.get("keadaan")})


def semak_url_tanpa_kod(s, pg: Page, perekam: PerekamUrl, db: Path, sid: str, selang: int, label: str) -> None:
    """(k) No stored kod in any URL: requests since the page was opened, page.url, URL-bearing attributes, the QR text."""
    panjang = baris_sesi(db, sid)
    pg.wait_for_function(ADA_KOD_JS, arg=panjang["panjang_kod"], timeout=60_000)
    sejak = perekam.bil_denyut()
    berdenyut = perekam.tunggu_denyut_baharu(pg, sejak, (selang + panjang["saat_putaran"] + 5) * 1000)
    pg.locator("[data-kod]").first.wait_for(timeout=60_000)  # at a window edge the kod is hidden until the next poll
    url = [*perekam.kumpul(pg), dekod(pg).get("teks") or ""]
    simpan = kod_db(db, sid)
    bocor = [(k, u[:80]) for k in simpan for u in url if mengandungi_kod(u, k)]
    s.rekod(f"(k) {label} tiada kod tersimpan dalam mana-mana URL (permintaan, page.url, atribut, QR)",
            berdenyut and len(simpan) >= 1 and len(url) >= 1 and not bocor,
            {"url_diperiksa": len(url), "permintaan": len(perekam.url), "kod_diperiksa": len(simpan),
             "denyut_dilihat": perekam.bil_denyut(), "bocor": len(bocor)})


def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    segar = baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["paparan"]["segarMs"]
    slug, db = benih["organisasi"][0]["slug"], Path(a.db)
    lain_org = benih["organisasi"][1]
    lain = {"slug": lain_org["slug"],
            "emel": next(x["emel"] for x in lain_org["ahli"] if x["peranan"] == "pengguna"),
            "emel_staf": next(x["emel"] for x in lain_org["ahli"] if x["peranan"] == "staf")}
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    tajuk = f"{AWALAN}{run}-{label}-paparan"
    lebar = opts.get("viewport", {}).get("width", 0)

    ctx, pg = masuk(b, opts, a.url, lang, slug, emel(benih, "staf"), benih["kataLaluanDemo"])
    perekam = PerekamUrl(pg)  # from here on: every request of the staf page, the opening of the sesi included
    sid = buka_sesi(s, pg, lang, slug, a.url, m, tajuk, label)
    if sid is None:
        ctx.close()
        return
    halaman = f"{a.url}/{lang}/o/{slug}/sesi/{sid}/paparan"
    kod = semak_html_dan_kod(s, ctx, pg, db, sid, halaman, label)
    selang = semak_denyut(s, b, opts, ctx, a, benih, lang, slug, lain, sid, label)
    semak_qr(s, pg, a, slug, sid, kod, label)
    semak_susun(s, pg, lebar, label, d)
    semak_url_tanpa_kod(s, pg, perekam, db, sid, selang, label)
    semak_nama(s, pg, db, slug, label)
    semak_gagal_poll(s, pg, db, sid, m, selang, label)
    semak_gerak(s, b, opts, a, benih, lang, slug, sid, pg, label)
    semak_milik(s, b, opts, a, benih, lang, slug, sid, db, m, tajuk, lebar, label, d)
    semak_tutup(s, pg, ctx, db, a, lang, slug, sid, m, selang, segar, label, d)
    ctx.close()


def tambah_arg(ap: argparse.ArgumentParser) -> None:
    ap.add_argument("--asas", default=os.environ.get("BETTER_AUTH_URL", None),
                    help="origin the QR must encode (BETTER_AUTH_URL of the server); default: --url")


def main() -> int:
    return jalan_suite(__doc__, bersihkan, muka_biasa, semak_muka, tambah_arg)


if __name__ == "__main__":
    sys.exit(main())

"""Printable QR per sumber (task 23, R14, P16) — WebKit, run from `tempah-bar-geometri.py --aliran qr`.

Per face (iPhone 13 in ms, 320x640 in en):
  - staf opening a print page gets the refusal panel and no QR;
  - the pentadbir follows "Print QR" from the sumber row in Settings to the print page: organisation name and the sumber
    name in BOTH languages (from the DB) are on the sheet, no page overflow, the QR is at least 160 px on screen, and the
    QR DRAWN in the page is decoded in the browser with jsQR (the vendored devDependency, no network) to exactly
    `<BETTER_AUTH_URL>/o/<slug>?sumber=<id>`, which is also the URL printed under it;
  - print media: top bar, navigation, print button and back link are not displayed and the QR is at least 4 cm
    (151.2 CSS px) square;
  - scanning while signed out: a fresh context opens the decoded URL, lands on sign-in, signs in as staf and ends on the
    day view of that ONE sumber (`?sumber=<id>` kept, one grid column);
  - an inactive sumber "e2e-<run>-qr" (inserted for the test, deleted at the end) shows the translated "not available"
    panel on the day view and on its print page, with no grid and no QR.
1440x900: one screenshot of the print page. Texts come from apps/tempah/mesej; sumber and org from the DB.
"""

from __future__ import annotations

import sqlite3
import time
import uuid
from pathlib import Path

from playwright.sync_api import Page

from hos_lokal import pastikan_lokal
from tempah_kelulusan import HALAMAN_JS, buka

AKAR = Path(__file__).resolve().parent.parent
JSQR = AKAR / "apps/tempah/node_modules/jsqr/dist/jsQR.js"
CM4_PX = 4 * 96 / 2.54  # 4 cm in CSS px (CSS fixes 1 in = 96 px = 2.54 cm)

# Decode the QR svg of the page: serialise it, draw it on a canvas at 6 px per viewBox unit, run jsQR.
DEKOD_JS = """async () => {
  const svg = document.querySelector('main svg[role=img]');
  if (!svg) return { ralat: 'tiada svg' };
  const vb = svg.viewBox.baseVal; const skala = 6;
  const w = Math.round(vb.width * skala), h = Math.round(vb.height * skala);
  const xml = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  await img.decode();
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
  const kod = jsQR(x.getImageData(0, 0, w, h).data, w, h);
  const r = svg.getBoundingClientRect();
  return { teks: kod ? kod.data : null, lebar: r.width, tinggi: r.height };
}"""

# Elements that must not print: the shell's header and navigation, and every button / link in the screen-only toolbar.
CETAK_JS = """() => {
  const nampak = (e) => e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0;
  const svg = document.querySelector('main svg[role=img]');
  const r = svg ? svg.getBoundingClientRect() : null;
  const kawalan = [...document.querySelectorAll('header, nav, main button, main a')].filter(nampak)
    .map(e => e.tagName + ':' + (e.innerText || '').trim().slice(0, 30));
  return { kawalan, lebar: r ? r.width : 0, tinggi: r ? r.height : 0 };
}"""


def org(db: Path, slug: str) -> tuple[str, str]:
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as c:
        return c.execute("SELECT id, nama FROM organisasi WHERE slug = ?", (slug,)).fetchone()


def sumber_aktif(db: Path, org_id: str) -> tuple[str, str, str]:
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as c:
        return c.execute("SELECT id, nama_ms, nama_en FROM sumber WHERE organisasi_id = ? AND aktif = 1 "
                         "ORDER BY nama_ms LIMIT 1", (org_id,)).fetchone()


def cipta_tidak_aktif(db: Path, org_id: str, awalan: str) -> str:
    """An inactive sumber for the test; `tempah_tetapan.bersihkan_sumber` deletes it (name prefix) at the end."""
    sid = str(uuid.uuid4())
    kini = int(time.time() * 1000)
    with sqlite3.connect(db, timeout=30) as c:
        jenis = c.execute("SELECT jenis FROM sumber WHERE organisasi_id = ? LIMIT 1", (org_id,)).fetchone()[0]
        c.execute("INSERT INTO sumber (id, organisasi_id, nama_ms, nama_en, jenis, kapasiti, aktif, dicipta_pada, "
                  "dikemas_kini_pada) VALUES (?, ?, ?, ?, ?, NULL, 0, ?, ?)",
                  (sid, org_id, f"{awalan}-qr", f"{awalan}-qr en", jenis, kini, kini))
    return sid


def dekod(pg: Page) -> dict:
    if not pg.evaluate("() => typeof jsQR === 'function'"):
        pg.add_script_tag(path=str(JSQR))
    return pg.evaluate(DEKOD_JS)


def jalan(s, b, h: dict) -> None:
    """`h` = helpers and data from the geometry script (see `tempah_kelulusan.jalan`) plus `db` and `asas` (BETTER_AUTH_URL)."""
    url, slug, db = h["url"], h["slug"], h["db"]
    org_id, nama_org = org(db, slug)
    sid, nama_ms, nama_en = sumber_aktif(db, org_id)
    jangka = f"{h['asas'].rstrip('/')}/o/{slug}?sumber={sid}"
    mati = cipta_tidak_aktif(db, org_id, h["awalan"])
    muka = [
        ("iphone13", "ms", dict(**h["peranti"]["iPhone 13"])),
        ("320", "en", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)),
    ]
    for nama, lang, opts in muka:
        m = h["mesej"](lang)
        qr, tt = m["tempah"]["qr"], m["tempah"]["tidakTersedia"]
        label = f"{nama}-{lang}"
        cetak = f"{url}/{lang}/o/{slug}/sumber/{sid}/cetak"

        # Staf: refusal panel, no QR, no sumber name.
        ctx, pg = h["masuk"](b, opts, url, lang, slug, h["tarikh"], h["emel"]["staf"], h["kata"])
        buka(pg, cetak)
        teks = pg.inner_text("main")
        s.rekod(f"(q) {label} staf ditolak, tiada QR",
                m["tempah"]["tetapan"]["tiadaAkses"]["tajuk"] in teks and pg.locator("main svg[role=img]").count() == 0
                and nama_ms not in teks and nama_en not in teks, {"awal": teks[:120]})
        ctx.close()

        # Pentadbir: Settings -> Print QR -> sheet.
        ctx, pg = h["masuk"](b, opts, url, lang, slug, h["tarikh"], h["emel"]["pentadbir"], h["kata"])
        buka(pg, f"{url}/{lang}/o/{slug}/tetapan")
        nama_lang = nama_ms if lang == "ms" else nama_en
        pg.get_by_role("link", name=qr["pautanNama"].replace("{nama}", nama_ms), exact=True).click()
        pg.wait_for_url(lambda u: u.split("?")[0].endswith(f"/sumber/{sid}/cetak"), timeout=60_000)
        pg.wait_for_selector("main svg[role=img]", timeout=60_000)
        teks = pg.inner_text("main")
        g = pg.evaluate(HALAMAN_JS)
        s.rekod(f"(q) {label} pautan Cetak QR membuka helaian; nama org + 2 bahasa; tiada limpahan",
                nama_org in teks and nama_ms in teks and nama_en in teks and g["sw"] <= g["cw"] and not g["kecil"],
                {"sw": g["sw"], "cw": g["cw"], "kecil": g["kecil"]})
        d = dekod(pg)
        s.rekod(f"(q) {label} QR dilukis didekod = URL hari sumber, >= 160 px, URL tercetak",
                d.get("teks") == jangka and d.get("lebar", 0) >= 160 and jangka in teks,
                {"dekod": d.get("teks"), "jangka": jangka, "lebar": round(d.get("lebar", 0), 1)})
        h["gambar"](pg, f"{label}-helaian")
        pg.emulate_media(media="print")
        c = pg.evaluate(CETAK_JS)
        s.rekod(f"(q) {label} cetak: tiada bar/nav/butang, QR >= 4 cm",
                not c["kawalan"] and min(c["lebar"], c["tinggi"]) >= CM4_PX - 0.5,
                {"kawalan": c["kawalan"], "lebar": round(c["lebar"], 1), "4cm": round(CM4_PX, 1)})
        h["gambar"](pg, f"{label}-cetak")
        pg.emulate_media(media="screen")

        # Inactive sumber: day view and print page show "not available", no grid, no QR.
        buka(pg, f"{url}/{lang}/o/{slug}?sumber={mati}")
        teks = pg.inner_text("main")
        s.rekod(f"(q) {label} sumber tidak aktif: hari = tidak tersedia, tiada grid",
                tt["tajuk"] in teks and pg.locator("main table").count() == 0, {"awal": teks[:120]})
        h["gambar"](pg, f"{label}-tidak-tersedia")
        buka(pg, f"{url}/{lang}/o/{slug}/sumber/{mati}/cetak")
        teks = pg.inner_text("main")
        s.rekod(f"(q) {label} sumber tidak aktif: cetak = tidak tersedia, tiada QR",
                tt["tajuk"] in teks and pg.locator("main svg[role=img]").count() == 0, {"awal": teks[:120]})
        ctx.close()

        # Scan while signed out: sign-in keeps the sumber, then the day view of that one sumber.
        ctx = b.new_context(**opts, locale="ms-MY" if lang == "ms" else "en-GB")
        pg = ctx.new_page()
        pg.goto(d.get("teks") or jangka, wait_until="networkidle", timeout=120_000)
        di_masuk = "/masuk" in pg.url and f"sumber%3D{sid}" in pg.url
        pg.wait_for_function("() => !!document.querySelector('input[type=email]') && "
                             "Object.keys(document.querySelector('form:has(input[type=password])')).some(k => k.startsWith('__react'))",
                             timeout=60_000)
        pastikan_lokal(pg.url)  # the seed password is for local dev servers only (J9a)
        pg.fill("input[type=email]", h["emel"]["staf"])
        pg.fill("input[type=password]", h["kata"])
        pg.click("form:has(input[type=password]) button[type=submit]")  # the demo block sits above the form (J1)
        pg.wait_for_url(lambda u: "/masuk" not in u, timeout=60_000)
        pg.wait_for_selector("tbody tr", timeout=60_000)
        lajur = pg.locator("thead th[scope=col]").count()
        teks = pg.inner_text("main")
        s.rekod(f"(q) {label} imbas tanpa log masuk -> masuk -> hari satu sumber",
                di_masuk and f"sumber={sid}" in pg.url and nama_lang in teks and lajur <= 2,
                {"url": pg.url.replace(url, ""), "lajur_th": lajur})
        h["gambar"](pg, f"{label}-imbas")
        ctx.close()

    ctx, pg = h["masuk"](b, dict(viewport={"width": 1440, "height": 900}), url, "en", slug, h["tarikh"],
                         h["emel"]["pentadbir"], h["kata"])
    buka(pg, f"{url}/en/o/{slug}/sumber/{sid}/cetak")
    g = pg.evaluate(HALAMAN_JS)
    s.rekod("(q) 1440-en helaian tiada limpahan", g["sw"] <= g["cw"], {"sw": g["sw"], "cw": g["cw"]})
    h["gambar"](pg, "1440-en-helaian")
    ctx.close()


def jalan_selamat(s, b, h: dict) -> None:
    try:
        jalan(s, b, h)
    except Exception as e:  # a broken step is a failed check with its message, not a crash without cleanup
        s.rekod(f"(q) aliran qr berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})


__all__ = ["jalan_selamat"]

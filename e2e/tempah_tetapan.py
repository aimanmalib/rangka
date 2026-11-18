"""Settings screen of Tempah (task 19, R12, R3, R2) — WebKit, run from `tempah-bar-geometri.py --aliran tetapan`.

Per face (iPhone 13 in ms, 320x640 in en): staf opening Settings gets the refusal panel and no form; the pentadbir
sees the rules form and the sumber list with no horizontal overflow and no button under 44 px; an invalid slot length
shows its field error under the field (aria-invalid, typed value kept); removing a type that a sumber still uses is
refused with the in-use message and nothing is saved; a new sumber "e2e-<run>-*" is added, then deactivated with two
taps (marked inactive as text) and is then absent from the day grid. 1440x900: one screenshot of the page.
The stored Tempah settings are compared before/after (must be unchanged) and the e2e sumber are deleted at the end.
Texts come from apps/tempah/mesej; the type in use and the org come from the DB, not from this file.
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from playwright.sync_api import Page

from tempah_kelulusan import HALAMAN_JS, buka


def org_id(db: Path, slug: str) -> str:
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as c:
        return c.execute("SELECT id FROM organisasi WHERE slug = ?", (slug,)).fetchone()[0]


def tetapan_tersimpan(db: Path, org: str) -> str | None:
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as c:
        r = c.execute("SELECT data FROM tetapan_tempah WHERE organisasi_id = ?", (org,)).fetchone()
        return None if r is None else r[0]


def jenis_digunakan(db: Path, org: str) -> str:
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as c:
        return c.execute("SELECT jenis FROM sumber WHERE organisasi_id = ? AND aktif = 1 ORDER BY nama_ms LIMIT 1",
                         (org,)).fetchone()[0]


def bersihkan_sumber(db: Path | None, awalan: str) -> int:
    if db is None or not db.exists():
        return 0
    with sqlite3.connect(db, timeout=30) as c:
        ids = [r[0] for r in c.execute("SELECT id FROM sumber WHERE nama_ms LIKE ?", (f"{awalan}%",))]
        for i in ids:
            c.execute("DELETE FROM audit WHERE sasaran LIKE ? OR butiran LIKE ?", (f"%{i}%", f"%{i}%"))
            c.execute("DELETE FROM tempahan WHERE sumber_id = ?", (i,))
        c.execute("DELETE FROM sumber WHERE nama_ms LIKE ?", (f"{awalan}%",))
    return len(ids)


def semak(s, pg: Page, label: str, h: dict) -> None:
    g = pg.evaluate(HALAMAN_JS)
    s.rekod(f"(t) {label} tiada limpahan, butang >= 44 px", g["sw"] <= g["cw"] and not g["kecil"], g)
    h["gambar"](pg, label)


def label_jenis(m: dict, kunci: str, lang: str, db: Path, org: str) -> str:
    """The label of type `kunci` as stored for the org (the settings row), else from the defaults in konfig.json."""
    simpan = tetapan_tersimpan(db, org)
    senarai = (json.loads(simpan) if simpan else m["konfig"]["tetapan"]["tempah"])["jenisSumber"]
    return next(j["label"][lang] for j in senarai if j["kunci"] == kunci)


def jalan(s, b, h: dict) -> None:
    """`h` = helpers and data from the geometry script (see `tempah_kelulusan.jalan`) plus `db` and `konfig`."""
    url, slug, db = h["url"], h["slug"], h["db"]
    org = org_id(db, slug)
    asal = tetapan_tersimpan(db, org)
    muka = [
        ("iphone13", "ms", dict(**h["peranti"]["iPhone 13"])),
        ("320", "en", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)),
    ]
    for nama, lang, opts in muka:
        m = h["mesej"](lang)
        tt = m["tempah"]["tetapan"]
        label = f"{nama}-{lang}"
        halaman = f"{url}/{lang}/o/{slug}/tetapan"

        # Staf: refusal, no form, no sumber names.
        ctx, pg = h["masuk"](b, opts, url, lang, slug, h["tarikh"], h["emel"]["staf"], h["kata"])
        buka(pg, halaman)
        teks = pg.inner_text("main")
        s.rekod(f"(t) {label} staf ditolak, tiada borang",
                tt["tiadaAkses"]["tajuk"] in teks and pg.locator("main form, main input").count() == 0,
                {"awal": teks[:120]})
        semak(s, pg, f"{label}-staf", h)
        ctx.close()

        # Pentadbir.
        ctx, pg = h["masuk"](b, opts, url, lang, slug, h["tarikh"], h["emel"]["pentadbir"], h["kata"])
        buka(pg, halaman)
        semak(s, pg, f"{label}-pentadbir", h)
        pr = tt["peraturan"]

        # Invalid slot length: error under the field, value kept, nothing saved.
        slot = pg.get_by_label(pr["panjangSlot"], exact=True)
        slot.fill("7")
        pg.get_by_role("button", name=pr["simpan"], exact=True).click()
        pg.wait_for_function("(el) => el.getAttribute('aria-invalid') === 'true'", arg=slot.element_handle(),
                             timeout=30_000)
        ralat_id = slot.get_attribute("aria-describedby") or ""
        ralat = " ".join(pg.locator(f"[id='{i}']").inner_text() for i in ralat_id.split() if i)
        s.rekod(f"(t) {label} slot 7 ditolak di bawah medan", slot.input_value() == "7" and ralat.strip() != "",
                {"ralat": ralat[:160]})
        h["gambar"](pg, f"{label}-ralat-slot")
        buka(pg, halaman)

        # Removing a type in use: refused with the in-use message.
        kunci = jenis_digunakan(db, org)
        lbl = label_jenis({"konfig": h["konfig"]}, kunci, "ms", db, org)
        pg.get_by_role("button", name=pr["buangNama"].replace("{nama}", lbl), exact=True).click()
        pg.get_by_role("button", name=pr["simpan"], exact=True).click()
        lbl_lang = label_jenis({"konfig": h["konfig"]}, kunci, lang, db, org)
        mesej = m["ralat"]["tempah"]["tetapan"]["jenisDigunakan"].replace("{label}", lbl_lang)
        try:
            pg.get_by_text(mesej, exact=False).first.wait_for(timeout=30_000)
            ada = True
        except Exception:
            ada = False
        s.rekod(f"(t) {label} buang jenis '{kunci}' yang dipakai ditolak", ada and tetapan_tersimpan(db, org) == asal,
                {"mesej": mesej})
        h["gambar"](pg, f"{label}-jenis-dipakai")
        semak(s, pg, f"{label}-jenis-dipakai-limpahan", h)
        buka(pg, halaman)

        # Add a sumber, deactivate it (two taps), then it is absent from the day grid.
        sm = tt["sumber"]
        nama_s = f"{h['awalan']}-sumber-{label}"
        tambah = pg.locator("section", has=pg.get_by_role("heading", name=sm["tambah"], exact=True))
        tambah.get_by_label(sm["namaMs"], exact=True).fill(nama_s)
        tambah.get_by_label(sm["namaEn"], exact=True).fill(f"{nama_s} en")
        tambah.get_by_label(sm["kapasiti"], exact=True).fill("5")
        tambah.get_by_role("button", name=sm["tambah"], exact=True).click()
        baris = pg.locator("li", has=pg.get_by_text(nama_s if lang == "ms" else f"{nama_s} en", exact=True)).last
        baris.wait_for(timeout=30_000)
        s.rekod(f"(t) {label} sumber ditambah", True, {"nama": nama_s})
        baris.get_by_role("button", name=sm["nyahaktif"], exact=True).click()
        h["gambar"](pg, f"{label}-sahkan-nyahaktif")
        baris.get_by_role("button", name=sm["sahkanNyahaktif"], exact=True).click()
        try:
            baris.get_by_text(sm["tidakAktif"], exact=True).wait_for(timeout=30_000)
            tidak_aktif = True
        except Exception:
            tidak_aktif = False
        s.rekod(f"(t) {label} sumber dinyahaktif (teks '{sm['tidakAktif']}')", tidak_aktif, {})
        semak(s, pg, f"{label}-selepas-nyahaktif", h)
        buka(pg, f"{url}/{lang}/o/{slug}?tarikh={h['tarikh']}")
        s.rekod(f"(t) {label} sumber tidak aktif tiada di grid", nama_s not in pg.inner_text("main"), {})
        ctx.close()

    ctx, pg = h["masuk"](b, dict(viewport={"width": 1440, "height": 900}), url, "en", slug, h["tarikh"],
                         h["emel"]["pentadbir"], h["kata"])
    buka(pg, f"{url}/en/o/{slug}/tetapan")
    semak(s, pg, "1440-en-pentadbir", h)
    ctx.close()
    s.rekod("(t) tetapan tersimpan tidak berubah", tetapan_tersimpan(db, org) == asal, {})


def jalan_selamat(s, b, h: dict) -> None:
    try:
        jalan(s, b, h)
    except Exception as e:  # a broken step is a failed check with its message, not a crash without cleanup
        s.rekod(f"(t) aliran tetapan berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})


__all__ = ["jalan_selamat", "bersihkan_sumber"]

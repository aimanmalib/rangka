#!/usr/bin/env python3
"""The judges' first minute (J1): from the laman to a FULL Tempah day grid in at most two clicks, without typing.

WebKit, two profiles (iPhone 13 and 1440x900), BM and EN. Each check prints LULUS/GAGAL with measurements:
  (a) laman /<lang>: the hero has one "Try <app>" link per ready demo of apps/laman/konfig.json (`a[data-cta=<kunci>]`),
      each pointing at `<urlAsas>/<lang>/masuk?demo=1`; neither the hero nor the header links to the laman's sign-in form
      (J19: a judge has no account there), and the header links to the judges' section #untuk-juri;
  (b) CLICK 1 = the Tempah hero link (local run: its path is opened on --tempah, the origin of the konfig URL is the live
      host), then the demo block sits ABOVE the password form;
  (c) CLICK 2 = "Try as admin" -> the org home of a new demo copy shows a day grid with >= 3 booking cells, at least one
      pending; no horizontal overflow; no key was typed (the script never types);
  (d) Tempah /<lang> and Hadir /<lang> home pages carry the admin and teacher demo buttons themselves;
  (e) /masuk without ?demo=1 on Tempah and Hadir: the demo block is above the password form;
  (f) Hadir /<lang>/masuk?demo=1 -> "Try as admin" -> the sessions list of the NEW demo copy has exactly one sesi with the
      "Open" badge (text from the Hadir message file), and its projector view `/paparan` shows a code of digits only, of
      the expected length (--kod-digit, default 6). It never signs in to the template organisation.
  (g) Tempah /<lang>/masuk?demo=1 -> "Try the haunted house" (the third button, J27-2) -> the grid of the NEW copy names the
      first sumber of apps/tempah/benih-rumah-hantu.json ("Hall of Mirrors" / "Bilik Cermin") and holds >= 1 booking.
  (d) expects three demo buttons on Tempah and two on Hadir, read from each app's settings.
--sabtu: the Tempah server runs with the test clock on a Saturday (e2e/jam_palsu.mjs, RANGKA_JAM_PALSU); only (c) is
  run there, and the grid must show the next open day (the date in ?tarikh-less view is not the server's Saturday),
  carry the "next open day" line, and hold >= 3 booking cells and >= 1 Free cell.
--lompat <message key>: the same as --sabtu for any test clock the grid jumps away from (J17: an open weekday after its
  last slot), with the jump line named by the key.
--db: also check `pnpm demo:set-semula` twice = the same state (every table but `audit`), and clean up at the end.
Without --db (for example against the live demo) nothing is cleaned: live demo copies expire on their own.

Usage (local dev servers; the Tempah/Hadir servers need RANGKA_DEMO_RAHSIA of >= 32 characters):
  python3 e2e/laluan_juri.py --laman http://localhost:3100 \
      --tempah http://localhost:3101 --hadir http://localhost:3102 --db state/rangka.db
  Saturday (restart the Tempah dev server first with
  NODE_OPTIONS="--import $PWD/e2e/jam_palsu.mjs" RANGKA_JAM_PALSU=2026-12-05T09:00:00+08:00):
  python3 e2e/laluan_juri.py --tempah http://localhost:3101 --sabtu --db state/rangka.db
Live: --laman https://rangka.sasateguh.com --tempah https://tempah-rangka.sasateguh.com --hadir https://hadir-rangka.sasateguh.com
--hanya-hadir: run (f) only (both profiles, both languages), for example right after a Hadir deploy or a nightly reset.
Screenshots (--gambar or $AUTOPILOT_BUKTI_DIR): juri-<profil>-<lang>-<langkah>.png.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import sqlite3
import sys
import time
from contextlib import closing
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import Page, sync_playwright

from demo_asas import (AKAR, BORANG_MULA, Semakan, asal_url, baca_json, bersih_demo, cari_butang, foto, konteks_demo,
                       langkah, limpah, tekan_demo, tetapan_demo_app)

LANG = ("en", "ms")
BLOK_DEMO = "[data-rangka=demo]"


def mesej(app: str, lang: str, kunci: str) -> str | None:
    """A message of apps/<app>/mesej/<lang>.json (then packages/teras) by dotted key; None when absent."""
    for f in (AKAR / f"apps/{app}/mesej/{lang}.json", AKAR / f"packages/teras/mesej/{lang}.json"):
        nilai = baca_json(f)
        for b in kunci.split("."):
            nilai = nilai.get(b) if isinstance(nilai, dict) else None
            if nilai is None:
                break
        if isinstance(nilai, str):
            return nilai
    return None


def demo_laman() -> list[dict]:
    return [d for d in baca_json(AKAR / "apps/laman/konfig.json")["demo"] if d.get("sedia")]


def ke_tempatan(href: str, url: str) -> str:
    """The same path and query on the server under test (a local run cannot follow the live host)."""
    u = urlparse(href)
    return f"{url}{u.path}{'?' + u.query if u.query else ''}"


def blok_di_atas(pg: Page) -> dict:
    """Top of the demo block and of the e-mail field of the password form."""
    return pg.evaluate("""() => {
      const b = document.querySelector('[data-rangka=demo]'), e = document.querySelector('input[type=email]');
      return {blok: b ? Math.round(b.getBoundingClientRect().top + scrollY) : null,
              emel: e ? Math.round(e.getBoundingClientRect().top + scrollY) : null};
    }""")


def isi_grid(pg: Page, lang: str) -> dict:
    """Booking cells of the day grid: every [data-sel] that is not a free button, not a free/unavailable span."""
    kosong = mesej("tempah", lang, "tempah.slot.kosong")
    tidak = mesej("tempah", lang, "tempah.slot.tidakBoleh")
    tunggu = mesej("tempah", lang, "status.menunggu")
    pg.wait_for_selector("[data-sel]", timeout=60_000)
    return pg.evaluate("""([kosong, tidak, tunggu]) => {
      const sel = [...document.querySelectorAll('[data-sel]')].filter(e => e.tagName !== 'BUTTON');
      const isi = sel.filter(e => { const t = e.innerText.trim(); return t && t !== kosong && t !== tidak; });
      const kepala = isi.filter(e => e.children.length && [...e.children].some(c => c.innerText.trim() && getComputedStyle(c).position !== 'absolute'));
      return {sel: document.querySelectorAll('[data-sel]').length, tempahan: kepala.length,
              menunggu: kepala.filter(e => e.innerText.includes(tunggu)).length,
              bebas: [...document.querySelectorAll('button[data-sel]')].length};
    }""", [kosong, tidak, tunggu])


def semak_laman(s: Semakan, pg: Page, a, lang: str, label: str, d: Path | None) -> str | None:
    """(a); returns the Tempah CTA href."""
    pg.goto(f"{a.laman}/{lang}", wait_until="networkidle", timeout=120_000)
    hero = pg.locator("section[aria-labelledby=tajuk-laman]")
    hasil = {}
    for dm in demo_laman():
        jangka = f"{dm['urlAsas']}/{lang}/masuk?demo=1"
        link = hero.locator(f"a[data-cta='{dm['kunci']}']")
        href = link.first.get_attribute("href") if link.count() else None
        teks = link.first.inner_text().strip() if link.count() else None
        label_jangka = mesej("laman", lang, f"laman.cuba.{dm['kunci']}")
        s.rekod(f"{label} {lang} (a) CTA wira {dm['kunci']}", href == jangka and teks is not None and teks == label_jangka,
                {"href": href, "jangka": jangka, "teks": teks})
        hasil[dm["kunci"]] = href
    masuk_wira = hero.locator(f"a[href$='/{lang}/masuk']").count()
    masuk_kepala = pg.locator(f"header a[href$='/{lang}/masuk']").count()
    juri_kepala = pg.locator("header a[href$='#untuk-juri']").count()
    s.rekod(f"{label} {lang} (a) tiada Sign in buntu; kepala ke #untuk-juri", masuk_wira == 0 and masuk_kepala == 0
            and juri_kepala >= 1, {"wira": masuk_wira, "kepala": masuk_kepala, "kepala_juri": juri_kepala})
    sw, cw = limpah(pg)
    s.rekod(f"{label} {lang} (a) tiada limpahan laman", sw <= cw, {"scrollWidth": sw, "clientWidth": cw})
    foto(pg, d, f"juri-{label}-{lang}-laman")
    return hasil.get("tempah")


def semak_grid(s: Semakan, pg: Page, a, lang: str, label: str, d: Path | None, lompat: str | None) -> None:
    """(c): press admin on the current sign-in page, then measure the grid. `lompat` = message key of the line the grid
    must show when the server clock sits on a day the grid jumps away from (--sabtu, --lompat)."""
    slug, saat = tekan_demo(pg, lang, "admin", a.bajet_s)
    g = isi_grid(pg, lang)
    sw, cw = limpah(pg)
    s.rekod(f"{label} {lang} (c) grid berisi selepas klik 2", g["tempahan"] >= 3 and g["menunggu"] >= 1 and sw <= cw,
            {**g, "saat": saat, "scrollWidth": sw, "clientWidth": cw, "slug_awalan": slug[:5]})
    if lompat:
        templat = mesej("tempah", lang, lompat) or ""
        awalan = templat.split("{")[0].strip()
        ada = bool(awalan) and awalan in pg.inner_text("main")
        s.rekod(f"{label} {lang} (c) lompat: baris {lompat}", ada, {"awalan": awalan})
        s.rekod(f"{label} {lang} (c) lompat: >= 1 sel Free", g["bebas"] >= 1, {"bebas": g["bebas"]})
    foto(pg, d, f"juri-{label}-{lang}-grid")


def semak_rumah(s: Semakan, pg: Page, url: str, app: str, lang: str, label: str, d: Path | None) -> None:
    """(d) + (e)."""
    pg.goto(f"{url}/{lang}", wait_until="networkidle", timeout=120_000)
    # The buttons are read from the app's own settings: three on Tempah (admin, teacher, haunted house), two on Hadir.
    kunci_app = [b["kunci"] for b in tetapan_demo_app(app)["butang"]]
    ada = {k: cari_butang(pg, lang, k, app)[0].count() for k in kunci_app}
    jumlah = pg.locator(BORANG_MULA).count()
    s.rekod(f"{label} {lang} (d) {app} rumah: {len(kunci_app)} butang demo",
            len(kunci_app) == (3 if app == "tempah" else 2) and all(v == 1 for v in ada.values())
            and jumlah == len(kunci_app), {**ada, "borang": jumlah})
    foto(pg, d, f"juri-{label}-{lang}-{app}-rumah")
    pg.goto(f"{url}/{lang}/masuk", wait_until="networkidle", timeout=120_000)
    k = blok_di_atas(pg)
    s.rekod(f"{label} {lang} (e) {app} /masuk: demo di atas borang",
            k["blok"] is not None and k["emel"] is not None and k["blok"] < k["emel"], k)


def semak_rumah_hantu(s: Semakan, pg: Page, a, lang: str, label: str, d: Path | None) -> None:
    """(g): "Try the haunted house" -> the grid of the new copy shows its first sumber and at least one booking."""
    pg.goto(f"{a.tempah}/{lang}/masuk?demo=1", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(pg, lang, "hantu", a.bajet_s, "tempah")
    g = isi_grid(pg, lang)
    sumber = baca_json(AKAR / "apps/tempah/benih-rumah-hantu.json")["sumber"][0]
    nama = sumber["namaEn" if lang == "en" else "namaMs"]
    ada_nama = nama in pg.inner_text("main")
    sw, cw = limpah(pg)
    s.rekod(f"{label} {lang} (g) rumah hantu: grid {nama} + tempahan", ada_nama and g["tempahan"] >= 1 and sw <= cw,
            {**g, "saat": saat, "scrollWidth": sw, "clientWidth": cw, "slug_awalan": slug[:5]})
    foto(pg, d, f"juri-{label}-{lang}-rumah-hantu")


def semak_hadir_buka(s: Semakan, pg: Page, a, lang: str, label: str, d: Path | None) -> None:
    """(f): a new Hadir demo copy has one open sesi, and its projector view shows a code."""
    pg.goto(f"{a.hadir}/{lang}/masuk?demo=1", wait_until="networkidle", timeout=120_000)
    slug, saat = tekan_demo(pg, lang, "admin", a.bajet_s)
    pg.wait_for_load_state("networkidle")
    teks_buka = mesej("hadir", lang, "status.hadir.dibuka")
    baris = pg.locator("main ul > li")
    lencana = [t.strip() for t in baris.locator("[data-lajur=keadaan]").all_inner_texts()]
    buka = [i for i, t in enumerate(lencana) if t == teks_buka]
    s.rekod(f"{label} {lang} (f) Hadir salinan baharu: tepat satu sesi Open", teks_buka is not None and len(buka) == 1,
            {"lencana": lencana, "saat": saat, "slug_awalan": slug[:5]})
    foto(pg, d, f"juri-{label}-{lang}-hadir-senarai")
    if len(buka) != 1:
        return
    href = baris.nth(buka[0]).locator("a").first.get_attribute("href") or ""
    pg.goto(f"{asal_url(pg.url)}{href.rstrip('/')}/paparan", wait_until="networkidle", timeout=120_000)
    kod_el = pg.locator("[data-kod]").first
    kod_el.wait_for(timeout=60_000)
    kod = kod_el.inner_text().strip()
    s.rekod(f"{label} {lang} (f) Hadir projektor: kod {a.kod_digit} digit", kod.isdigit() and len(kod) == a.kod_digit,
            {"digit": len(kod), "nombor_sahaja": kod.isdigit(), "laluan_akhir": urlparse(pg.url).path.rsplit("/", 1)[-1]})
    foto(pg, d, f"juri-{label}-{lang}-hadir-paparan")


def profil(p) -> dict:
    return {"iphone13": dict(p.devices["iPhone 13"]), "1440": {"viewport": {"width": 1440, "height": 900}}}


def jalan(s: Semakan, b, p, a, d: Path | None) -> None:
    for label, opts in profil(p).items():
        for lang in LANG:
            ctx, _ = konteks_demo(b, opts, f"{label}-{lang}")
            pg = ctx.new_page()
            try:
                if a.hanya_hadir:
                    langkah(s, f"{label} {lang} (f)", lambda: semak_hadir_buka(s, pg, a, lang, label, d))
                    continue
                if a.lompat:
                    pg.goto(f"{a.tempah}/{lang}/masuk?demo=1", wait_until="networkidle", timeout=120_000)
                    langkah(s, f"{label} {lang} (c) lompat", lambda: semak_grid(s, pg, a, lang, label, d, a.lompat))
                    continue
                href = langkah(s, f"{label} {lang} (a)", lambda: semak_laman(s, pg, a, lang, label, d))
                if href:
                    # click 1: the live run clicks the link itself; a local run opens the same path on --tempah
                    if asal_url(href) == asal_url(a.tempah):
                        pg.locator("a[data-cta='tempah']").first.click()
                        pg.wait_for_load_state("networkidle")
                    else:
                        pg.goto(ke_tempatan(href, a.tempah), wait_until="networkidle", timeout=120_000)
                    k = blok_di_atas(pg)
                    s.rekod(f"{label} {lang} (b) klik 1 -> demo di atas borang",
                            k["blok"] is not None and (k["emel"] is None or k["blok"] < k["emel"]), {**k, "url": pg.url})
                    langkah(s, f"{label} {lang} (c)", lambda: semak_grid(s, pg, a, lang, label, d, False))
                for app, url in (("tempah", a.tempah), ("hadir", a.hadir)):
                    langkah(s, f"{label} {lang} (d/e) {app}", lambda: semak_rumah(s, pg, url, app, lang, label, d))
                langkah(s, f"{label} {lang} (g)", lambda: semak_rumah_hantu(s, pg, a, lang, label, d))
                langkah(s, f"{label} {lang} (f)", lambda: semak_hadir_buka(s, pg, a, lang, label, d))
            finally:
                ctx.close()


# Two kinds of column change on every reset by design and are left out of the comparison:
# - `tempahan.id`: the reset restores the template organisation by deleting its bookings and inserting them again
#   (`pulihTemplatTempah`), so every booking row gets a new random id; its content must stay the same.
# - the showcase organisation (apps/tempah/benih-rumah-hantu.json) is re-seeded at the CURRENT instant
#   (`semaiSemulaTempah`): its rows also carry the reset instant in `dicipta_pada` / `dikemas_kini_pada`.
# Every other column of every row of every table is compared whole.
ABAI_SEMUA = {"tempahan": ("id",)}
ABAI_PAMERAN = ("id", "dicipta_pada", "dikemas_kini_pada")


def cap_db(db: Path) -> dict[str, str]:
    """Count + hash of the sorted rows of every table but `audit` (and the migration journals)."""
    pameran = [baca_json(AKAR / "apps/tempah/benih-rumah-hantu.json").get("organisasi")]
    with closing(sqlite3.connect(f"file:{db.as_posix()}?mode=ro", uri=True, timeout=30)) as c:
        jadual = [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' "
                                          "AND name NOT LIKE '%migrations%' AND name <> 'audit' ORDER BY name")]
        id_pameran = {r[0] for r in c.execute(
            f"SELECT id FROM organisasi WHERE slug IN ({','.join('?' * len(pameran))})", pameran)}
        hasil = {}
        for j in jadual:
            lajur = [r[1] for r in c.execute(f'PRAGMA table_info("{j}")')]
            i_org = lajur.index("organisasi_id") if "organisasi_id" in lajur else None
            semua = {i for i, n in enumerate(lajur) if n in ABAI_SEMUA.get(j, ())}
            pam = {i for i, n in enumerate(lajur) if n in ABAI_PAMERAN}

            def bentuk(r: tuple) -> str:
                buang = semua | (pam if i_org is not None and r[i_org] in id_pameran else set())
                return repr(tuple(v for i, v in enumerate(r) if i not in buang))

            baris = sorted(bentuk(r) for r in c.execute(f'SELECT * FROM "{j}"'))
            hasil[j] = f"{len(baris)}:{hashlib.sha256(chr(10).join(baris).encode()).hexdigest()[:12]}"
        return hasil


def semak_set_semula(s: Semakan, db: Path) -> None:
    rc1 = bersih_demo(db)
    satu = cap_db(db)
    rc2 = bersih_demo(db)
    dua = cap_db(db)
    beza = sorted(k for k in set(satu) | set(dua) if satu.get(k) != dua.get(k))
    s.rekod("pnpm demo:set-semula dua kali = keadaan sama", rc1 == 0 and rc2 == 0 and not beza,
            {"rc": [rc1, rc2], "jadual": len(satu), "beza": beza})


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--laman", default=os.environ.get("LAMAN_URL", "http://localhost:3100"))
    ap.add_argument("--tempah", default=os.environ.get("TEMPAH_URL", "http://localhost:3101"))
    ap.add_argument("--hadir", default=os.environ.get("HADIR_URL", "http://localhost:3102"))
    ap.add_argument("--db", default=None, help="local SQLite database of the servers (enables cleanup + reset check)")
    ap.add_argument("--sabtu", action="store_true", help="the Tempah server runs on the Saturday test clock")
    ap.add_argument("--lompat", default=None,
                    help="message key of the jump line the first grid must show (the Tempah server runs on a test clock "
                         "after the last slot of an open day); --sabtu = tempah.grid.lompatHariBuka")
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    ap.add_argument("--bajet-s", type=float, default=60.0)
    ap.add_argument("--hanya-hadir", action="store_true", help="run check (f) only")
    ap.add_argument("--kod-digit", type=int, default=6, help="expected length of the projector code (Hadir settings)")
    a = ap.parse_args()
    if a.sabtu and not a.lompat:
        a.lompat = "tempah.grid.lompatHariBuka"
    db = Path(a.db).resolve() if a.db else None
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    s = Semakan()
    mula = time.time()
    print(f"laman {a.laman} · tempah {a.tempah} · hadir {a.hadir} · db {db} · lompat {a.lompat}", flush=True)
    try:
        with sync_playwright() as p:
            b = p.webkit.launch()
            try:
                jalan(s, b, p, a, d)
            except Exception as e:
                s.rekod(f"suite berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})
            finally:
                b.close()
    finally:
        if db is not None:
            langkah(s, "set semula", lambda: semak_set_semula(s, db))
    print(f"masa {round(time.time() - mula)} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    rc = 1 if s.gagal else 0
    print(f"rc={rc}", flush=True)
    return rc


if __name__ == "__main__":
    sys.exit(main())

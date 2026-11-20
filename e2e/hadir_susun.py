#!/usr/bin/env python3
"""Phone layout of every Hadir page (task 28, R9 R11 R12) — WebKit.

Faces: iPhone 13 (ms), 320x640 (en), 1440x900 (ms), and 1920x1080 (en) for the projector page only. Each check is
printed as LULUS/GAGAL with its measurements. The pentadbir of the first seeded organisation opens an `e2e-` sesi through
the form and visits the pages below; a pengguna visits the two refusal panels.
Pages: sesi list, `sesi/baharu`, sesi detail, projector, check-in `hadir/<id>`, `saya`, `tetapan`.
  (a) phone faces: no element's right edge beyond innerWidth and `scrollWidth <= clientWidth`, at the top and after scrolling
      to the bottom (`body` has `overflow-x: hidden`, which hides overflow from `scrollWidth`, so the element rects count);
  (b) every face but 1920: each visible a[href], button, input (not hidden), select, textarea, summary and [role=button] is
      at least 44x44 px. A link inside running text of a `p` is exempt. A checkbox or radio is a 24 px box whose tap target
      is its row label (a click on the label toggles it), so the label is measured. Each short target is printed with its size;
  (c) every face but 1920, check-in page: press Tab until a button, a link and an input have had focus. Each shows a computed
      outline (width >= 2 px, style not `none`) fully inside the viewport and not clipped by an ancestor that has overflow;
  (d) phones, check-in page: after focusing the kod field and after a wrong kod shows its result the "Hadir" button is fully
      visible, its bottom <= the top of the bottom bar (+-1 px) and the result block is not covered by it. At 1440 the button
      is in flow (its band is not `position: sticky`);
  (e) 1440: the left rail is visible at the left edge and `main` is <= 960 px wide on every page except the projector;
  (f) projector at 1920x1080: the kod's font size is larger than every other visible text, the kod box is at least as wide as
      the QR box, and the page is wider than 960 px. On the phone faces the QR starts below the kod box and nothing overflows;
  (g) `/<lang>/o/<slug>/tiada-e2e` and `/<lang>/tiada-e2e`: HTTP 404, `<html lang>` = the language, and the not-found heading
      of apps/hadir/mesej/<lang>.json;
  (h) phone faces: the refusal panels of the projector page and of `sesi/baharu` (a pengguna) link back to the sesi list.
Every sesi this script creates (title prefix `e2e-`) is deleted at the end and on SIGTERM. Nothing else is written.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_susun.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB; screenshots (one per face and page) go to --gambar or $AUTOPILOT_BUKTI_DIR.
Accounts and password come from packages/teras/benih.json (first organisation); texts from apps/hadir/mesej/<lang>.json.
Exit code 1 when any check fails.
"""

from __future__ import annotations

import sys
from pathlib import Path

from playwright.sync_api import Page

from hadir_asas import baris_sesi, buka_sesi, hidrat_borang, jalan_suite, kod_db, muka_biasa
from hadir_layout import AKAR, Semakan, baca_json
from hadir_sesi import AWALAN, bersihkan, emel, masuk

SENTUH = 44
TOL = 0.5
LEBAR_MAKS = 960

NAMPAK_JS = """const nampak = e => {
  const r = e.getBoundingClientRect(), g = getComputedStyle(e);
  return r.width > 0 && r.height > 0 && g.visibility !== 'hidden' && g.display !== 'none';
};"""

# Elements whose right edge is beyond the viewport. A descendant of a sideways scroller (overflow-x auto or scroll) is left out.
LIMPAH_JS = """() => {
  const w = innerWidth, lebih = [];
  for (const e of document.querySelectorAll('body *')) {
    const r = e.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const g = getComputedStyle(e);
    if (g.display === 'none' || g.visibility === 'hidden') continue;
    if (r.right <= w + 0.5) continue;
    let gelongsor = false;
    for (let p = e.parentElement; p; p = p.parentElement) {
      if (['auto', 'scroll'].includes(getComputedStyle(p).overflowX)) { gelongsor = true; break; }
    }
    if (!gelongsor) lebih.push({ e: e.tagName + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''),
                                 kanan: Math.round(r.right * 10) / 10 });
  }
  return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, w, lebih: lebih.slice(0, 8) };
}"""

SASARAN_JS = """() => {
  %s
  const pendek = [];
  const sel = 'a[href], button, input, select, textarea, summary, [role=button]';
  for (const e of document.querySelectorAll(sel)) {
    if (e.tagName === 'INPUT' && e.type === 'hidden') continue;
    if (!nampak(e)) continue;
    if (e.tagName === 'A') {
      const p = e.closest('p');
      if (p && [...p.childNodes].some(n => n.nodeType === 3 && n.textContent.trim() !== '')) continue;
    }
    const kotak = (e.tagName === 'INPUT' && ['checkbox', 'radio'].includes(e.type) && e.labels && e.labels[0]) ? e.labels[0] : e;
    const r = kotak.getBoundingClientRect();
    if (r.width < %d - %s || r.height < %d - %s)
      pendek.push({ e: e.tagName.toLowerCase() + (e.type ? '[' + e.type + ']' : ''),
                    t: (e.innerText || e.getAttribute('aria-label') || e.name || e.id || '').trim().slice(0, 30),
                    lebar: Math.round(r.width * 10) / 10, tinggi: Math.round(r.height * 10) / 10 });
  }
  return pendek;
}""" % (NAMPAK_JS, SENTUH, TOL, SENTUH, TOL)

SUSUN_JS = """() => {
  const nav = document.querySelector('[data-nav-rangka]'), main = document.querySelector('main');
  const r = nav ? nav.getBoundingClientRect() : null;
  return { nav: nav ? getComputedStyle(nav).position : null, kiri: r ? r.left : null, lebarNav: r ? r.width : null,
           lebarMain: main ? main.getBoundingClientRect().width : null };
}"""

# The focused element and its focus ring (outline width, style, and where the ring is drawn).
FOKUS_JS = """() => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  const g = getComputedStyle(e), r = e.getBoundingClientRect();
  const w = parseFloat(g.outlineWidth) || 0, o = parseFloat(g.outlineOffset) || 0, luar = Math.max(0, w + o);
  const k = { kiri: r.left - luar, atas: r.top - luar, kanan: r.right + luar, bawah: r.bottom + luar };
  const dalam = (a, b) => k.kiri >= b.left - 0.5 && k.atas >= b.top - 0.5 && k.kanan <= b.right + 0.5 && k.bawah <= b.bottom + 0.5;
  const klip = [];
  for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const s = getComputedStyle(p);
    if ([s.overflowX, s.overflowY].some(v => v !== 'visible') && !dalam(k, p.getBoundingClientRect()))
      klip.push(p.tagName.toLowerCase() + (typeof p.className === 'string' && p.className ? '.' + p.className.split(' ')[0] : ''));
  }
  const jenis = e.tagName === 'A' ? 'pautan' : (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.tagName) ? 'input'
    : (['BUTTON', 'SUMMARY'].includes(e.tagName) || e.getAttribute('role') === 'button' ? 'butang' : 'lain'));
  return { jenis, e: e.tagName.toLowerCase(), t: (e.innerText || e.getAttribute('aria-label') || e.id || '').trim().slice(0, 24),
           lebar: w, gaya: g.outlineStyle, offset: o,
           diViewport: k.kiri >= -0.5 && k.atas >= -0.5 && k.kanan <= innerWidth + 0.5 && k.bawah <= innerHeight + 0.5,
           klip, kotak: [k.kiri, k.atas, k.kanan, k.bawah].map(x => Math.round(x * 10) / 10), vp: [innerWidth, innerHeight] };
}"""

# The "Hadir" button, its band, the result block and the bottom bar, in viewport coordinates.
BUTANG_JS = """() => {
  const b = document.querySelector('main form button[type=submit]'), pita = document.querySelector('[data-pita-bawah]');
  const hasil = document.querySelector('[data-hasil]'), bar = document.querySelector('[data-bar-rangka]');
  const nav = document.querySelector('[data-nav-rangka]');
  const r = e => { if (!e) return null; const q = e.getBoundingClientRect(); return { atas: q.top, bawah: q.bottom }; };
  const tetap = !!nav && getComputedStyle(nav).position === 'fixed';
  return { butang: r(b), pita: r(pita), hasil: hasil && hasil.textContent.trim() !== '' ? r(hasil) : null, barBawah: bar.getBoundingClientRect().bottom,
           navAtas: tetap ? nav.getBoundingClientRect().top : null, tinggi: innerHeight,
           kedudukan: pita ? getComputedStyle(pita).position : null };
}"""

PAPARAN_JS = """() => {
  %s
  const kod = document.querySelector('[data-kod]'), fs = e => parseFloat(getComputedStyle(e).fontSize);
  let maks = 0, siapa = '';
  for (const e of document.querySelectorAll('body *')) {
    if (e === kod || !nampak(e)) continue;
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim() !== '') && fs(e) > maks) {
      maks = fs(e); siapa = e.tagName.toLowerCase() + ':' + e.textContent.trim().slice(0, 24);
    }
  }
  const kotak = kod.parentElement.getBoundingClientRect(), qr = document.querySelector('main aside > div');
  const q = qr ? qr.getBoundingClientRect() : null;
  return { kodFs: fs(kod), lainMaks: maks, lainSiapa: siapa, lebarKotakKod: kotak.width, lebarQr: q ? q.width : null,
           qrAtas: q ? q.top : null, kodBawah: kotak.bottom, lebarMain: document.querySelector('main').getBoundingClientRect().width };
}""" % NAMPAK_JS

RANGKA_RAF = "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))"


def muka_susun(p) -> list[tuple[str, str, dict]]:
    """The three shared faces plus 1920x1080 (en), used for the projector page only."""
    return [*muka_biasa(p), ("1920-en", "en", dict(viewport={"width": 1920, "height": 1080}))]


def gambar(pg: Page, d: Path | None, label: str, halaman: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-susun-{label}-{halaman}.png"), full_page=True)


def buka(pg: Page, url: str, tunggu: str) -> None:
    pg.goto(url, wait_until="networkidle", timeout=120_000)
    pg.wait_for_selector(tunggu, timeout=60_000)


def halaman_ahli(lang: str, slug: str, sid: str) -> list[tuple[str, str, str]]:
    dasar = f"/{lang}/o/{slug}"
    return [("senarai", dasar, "main h1"), ("baharu", f"{dasar}/sesi/baharu", "main form"),
            ("sesi", f"{dasar}/sesi/{sid}", "main h1"), ("paparan", f"{dasar}/sesi/{sid}/paparan", "[data-kod]"),
            ("daftar", f"{dasar}/hadir/{sid}", "main form input"), ("saya", f"{dasar}/saya", "main h1"),
            ("tetapan", f"{dasar}/tetapan", "main form")]


def ukur_halaman(pg: Page) -> dict:
    atas = pg.evaluate(LIMPAH_JS)
    pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)")
    pg.evaluate(RANGKA_RAF)
    bawah = pg.evaluate(LIMPAH_JS)
    pg.evaluate("() => window.scrollTo(0, 0)")
    pg.evaluate(RANGKA_RAF)
    return {"atas": atas, "bawah": bawah, "pendek": pg.evaluate(SASARAN_JS), "susun": pg.evaluate(SUSUN_JS)}


def semak_halaman(s: Semakan, pg: Page, u: dict, label: str, nama: str, telefon: bool, lebar_1440: bool) -> None:
    if telefon:
        a, z = u["atas"], u["bawah"]
        s.rekod(f"(a) {label} {nama} tiada limpahan (atas dan bawah, scrollWidth dan kotak elemen)",
                a["sw"] <= a["cw"] and z["sw"] <= z["cw"] and not a["lebih"] and not z["lebih"],
                {"atas": a, "bawah": z})
    s.rekod(f"(b) {label} {nama} sasaran sentuh >= {SENTUH}x{SENTUH} px", not u["pendek"], {"pendek": u["pendek"]})
    if lebar_1440:
        t = u["susun"]
        lulus = (t["nav"] is not None and t["nav"] != "fixed" and t["kiri"] <= 1 and t["lebarNav"] > 0
                 and (nama == "paparan" or t["lebarMain"] <= LEBAR_MAKS + 1))
        s.rekod(f"(e) {label} {nama} lajur kiri kelihatan, kandungan <= {LEBAR_MAKS} px"
                + (" (paparan dikecualikan)" if nama == "paparan" else ""), lulus, t)


def semak_fokus(s: Semakan, pg: Page, url: str, label: str) -> None:
    """(c) Tab until a button, a link and an input have had focus; each ring is drawn, in the viewport and not clipped."""
    buka(pg, url, "main form input")
    hidrat_borang(pg)
    pg.evaluate("() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); }")
    dapat: dict[str, dict] = {}
    for _ in range(80):
        pg.keyboard.press("Tab")
        f = pg.evaluate(FOKUS_JS)
        if f is not None and f["jenis"] in ("butang", "pautan", "input") and f["jenis"] not in dapat:
            dapat[f["jenis"]] = f
        if len(dapat) == 3:
            break
    for jenis in ("butang", "pautan", "input"):
        f = dapat.get(jenis)
        lulus = (f is not None and f["lebar"] >= 2 and f["gaya"] != "none" and f["diViewport"] and not f["klip"])
        s.rekod(f"(c) {label} cincin fokus {jenis}: outline >= 2 px, dalam viewport, tidak dipotong", lulus,
                f if f is not None else {"ralat": "tidak sampai dengan Tab"})


def kod_salah(db: Path, sid: str) -> str:
    n = baris_sesi(db, sid)["panjang_kod"]
    simpan = kod_db(db, sid)
    return next(c for c in ("1" * n, "2" * n, "3" * n) if c not in simpan)


def semak_butang(s: Semakan, pg: Page, db: Path, url: str, sid: str, label: str, telefon: bool) -> None:
    """(d) The "Hadir" button against the bottom bar and the result block."""
    buka(pg, url, "main form input")
    hidrat_borang(pg)
    pg.locator("main form input").click()
    pg.evaluate(RANGKA_RAF)
    u = pg.evaluate(BUTANG_JS)
    if not telefon:
        s.rekod(f"(d) {label} butang Hadir dalam aliran (bukan sticky)", u["kedudukan"] != "sticky" and u["navAtas"] is None,
                {"pita": u["kedudukan"], "navAtas": u["navAtas"]})
        return

    def tampak(u: dict) -> bool:
        b, ruang = u["butang"], (u["navAtas"] if u["navAtas"] is not None else u["tinggi"])
        return b is not None and b["atas"] >= 0 and b["bawah"] <= ruang + 1 and (u["navAtas"] is None or b["bawah"] <= u["navAtas"] + 1)

    s.rekod(f"(d) {label} medan difokus: butang Hadir kelihatan penuh, bawahnya <= atas bar bawah", tampak(u)
            and u["kedudukan"] == "sticky", u)
    pg.locator("main form input").fill(kod_salah(db, sid))
    pg.locator("main form button[type=submit]").click()
    pg.wait_for_selector('[data-hasil="kodSalah"]', timeout=30_000)
    pg.evaluate(RANGKA_RAF)
    pg.evaluate(RANGKA_RAF)
    u = pg.evaluate(BUTANG_JS)
    h = u["hasil"]
    tidak_tutup = h is not None and u["pita"] is not None and h["bawah"] <= u["pita"]["atas"] + TOL and h["atas"] >= u["barBawah"] - TOL
    s.rekod(f"(d) {label} selepas kod salah: butang Hadir kelihatan, keputusan tidak ditutup olehnya", tampak(u) and tidak_tutup, u)


def semak_paparan(s: Semakan, pg: Page, url: str, label: str, lebar: int) -> None:
    """(f) The kod is the largest thing on the projector page; at 1920 it uses the full width."""
    buka(pg, url, "[data-kod]")
    u = pg.evaluate(PAPARAN_JS)
    if lebar >= 1900:
        s.rekod(f"(f) {label} paparan: fon kod > semua teks lain, kotak kod >= kotak QR, halaman > {LEBAR_MAKS} px",
                u["kodFs"] > u["lainMaks"] and u["lebarQr"] is not None and u["lebarKotakKod"] >= u["lebarQr"] - TOL
                and u["lebarMain"] > LEBAR_MAKS, u)
    elif lebar < 1024:
        s.rekod(f"(f) {label} paparan: QR di bawah kod, satu lajur", u["qrAtas"] is not None and u["qrAtas"] >= u["kodBawah"] - 1, u)


def semak_404(s: Semakan, pg: Page, url: str, lang: str, slug: str, m: dict, label: str) -> None:
    """(g) An unknown path answers 404 in the language of the URL."""
    for jalan in (f"/{lang}/o/{slug}/tiada-e2e", f"/{lang}/tiada-e2e"):
        r = pg.goto(f"{url}{jalan}", wait_until="networkidle", timeout=120_000)
        h1 = pg.locator("h1").first.inner_text()
        html_lang = pg.evaluate("() => document.documentElement.lang")
        s.rekod(f"(g) {label} {jalan}: 404, lang={lang}, tajuk tiada-dijumpai dalam bahasa itu",
                r is not None and r.status == 404 and html_lang == lang and h1 == m["tiada"]["tajuk"],
                {"status": r.status if r else None, "lang": html_lang, "h1": h1, "dijangka": m["tiada"]["tajuk"]})


def semak_tolak(s: Semakan, b, opts: dict, a, lang: str, slug: str, sid: str, m: dict, benih: dict, label: str,
                d: Path | None, u_telefon: bool) -> None:
    """(a)(b)(h) The refusal panels a pengguna sees: layout, tap size and the link back to the sesi list."""
    ctx, pg = masuk(b, opts, a.url, lang, slug, emel(benih, "pengguna"), benih["kataLaluanDemo"])
    pulang = m["hadir"]["tiadaIzin"]["pulang"]
    for nama, jalan in (("baharu-ditolak", f"/{lang}/o/{slug}/sesi/baharu"),
                        ("paparan-ditolak", f"/{lang}/o/{slug}/sesi/{sid}/paparan")):
        buka(pg, f"{a.url}{jalan}", "main h1")
        semak_halaman(s, pg, ukur_halaman(pg), label, nama, u_telefon, False)
        pautan = pg.locator(f'main a[href$="/o/{slug}"]')
        teks = pautan.first.inner_text().strip() if pautan.count() else None
        s.rekod(f"(h) {label} {nama}: pautan kembali ke senarai sesi", teks == pulang, {"teks": teks, "dijangka": pulang})
        gambar(pg, d, label, nama)
    ctx.close()


def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    url, slug, db = a.url, benih["organisasi"][0]["slug"], Path(a.db)
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    lebar = opts["viewport"]["width"]
    telefon, desktop, projektor_sahaja = lebar < 1024, 1024 <= lebar < 1900, lebar >= 1900
    ctx, pg = masuk(b, opts, url, lang, slug, emel(benih, "pentadbir"), benih["kataLaluanDemo"])
    sid = buka_sesi(s, pg, lang, slug, url, m, f"{AWALAN}{run}-susun-{label}", label, "0")
    if sid is None:
        raise RuntimeError("sesi tidak dapat dibuka")

    if projektor_sahaja:
        semak_paparan(s, pg, f"{url}/{lang}/o/{slug}/sesi/{sid}/paparan", label, lebar)
        gambar(pg, d, label, "paparan")
        ctx.close()
        return

    for nama, jalan, tunggu in halaman_ahli(lang, slug, sid):
        buka(pg, f"{url}{jalan}", tunggu)
        semak_halaman(s, pg, ukur_halaman(pg), label, nama, telefon, desktop)
        if nama == "paparan" and telefon:
            semak_paparan(s, pg, f"{url}{jalan}", label, lebar)
        gambar(pg, d, label, nama)

    daftar = f"{url}/{lang}/o/{slug}/hadir/{sid}"
    semak_fokus(s, pg, daftar, label)
    semak_butang(s, pg, db, daftar, sid, label, telefon)
    gambar(pg, d, label, "daftar-hasil")
    semak_404(s, pg, url, lang, slug, m, label)
    ctx.close()
    semak_tolak(s, b, opts, a, lang, slug, sid, m, benih, label, d, telefon)


def main() -> int:
    return jalan_suite(__doc__ or "", bersihkan, muka_susun, semak_muka)


if __name__ == "__main__":
    sys.exit(main())

"""Approval flow of Tempah (task 18, R9, R10) — WebKit, run from `tempah-bar-geometri.py --aliran kelulusan`.

Staf books three slots on the day grid (titles "e2e-<run>-*"), cancels one on "My bookings" (two taps), the pentadbir
approves one and rejects one with a reason on "Approvals", then staf sees each status and the reason. Staf opening
"Approvals" gets the refusal panel and no rows. On every page: no horizontal overflow, every button >= 44 px tall.
Faces: iPhone 13 (ms) and 320x640 (en) for staf, 1440x900 for the pentadbir. Texts come from apps/tempah/mesej.
"""

from __future__ import annotations

from pathlib import Path
from typing import Callable

from playwright.sync_api import Page

HALAMAN_JS = """() => {
  const butang = [...document.querySelectorAll('main button, main a[aria-current], nav a')]
    .filter(b => b.offsetParent !== null)
    .map(b => ({ t: (b.innerText || '').trim().slice(0, 30), h: Math.round(b.getBoundingClientRect().height) }));
  return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
           kecil: butang.filter(b => b.h < 44) };
}"""

# True once no list row holding title t has a button named exactly n, nor a busy/disabled one (action still running).
TIADA_BUTANG_JS = """([t, n]) => [...document.querySelectorAll('li')].filter(l => l.innerText.includes(t))
  .every(l => ![...l.querySelectorAll('button')].some(b => b.innerText.trim() === n || b.disabled))"""


def baris(pg: Page, tajuk: str):
    return pg.locator("li", has=pg.locator(f"text={tajuk}")).last


def tempah(pg: Page, ketuk: Callable[[Page, str], None], sel_bebas: Callable, tajuk: str, langkau: set[str]) -> str:
    """Book the first free slot of row 2+ that is not in `langkau`; returns its data-sel key."""
    pg.evaluate("window.scrollTo(0, 0)")
    k = sel_bebas(pg, 2, langkau)
    ketuk(pg, k)
    pg.fill("form[aria-label] input", tajuk)
    pg.locator("form[aria-label] button[type=submit]").click()
    pg.wait_for_selector("form[aria-label]", state="detached", timeout=30_000)
    return k


def buka(pg: Page, url: str) -> None:
    pg.goto(url, wait_until="networkidle", timeout=120_000)
    # Client buttons act only after hydration.
    pg.wait_for_function("() => [...document.querySelectorAll('main button')].every(b => "
                         "Object.keys(b).some(k => k.startsWith('__react')))", timeout=60_000)


def semak_halaman(s, pg: Page, label: str, gambar: Callable[[Page, str], None]) -> None:
    g = pg.evaluate(HALAMAN_JS)
    s.rekod(f"(k) {label} tiada limpahan, butang >= 44 px", g["sw"] <= g["cw"] and not g["kecil"], g)
    gambar(pg, label)


def jalan(s, b, h: dict) -> None:
    """`h` = helpers and data from the geometry script: masuk, ketuk, sel_bebas, mesej(lang), url, slug, tarikh,
    emel, kata, awalan, gambar(pg, nama)."""
    url, slug = h["url"], h["slug"]
    lebar = dict(viewport={"width": 1440, "height": 900})
    muka = [
        ("iphone13", "ms", dict(**h["peranti"]["iPhone 13"])),
        ("320", "en", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)),
    ]
    for nama, lang, opts in muka:
        m = h["mesej"](lang)
        st, tab = m["status"], m["tempah"]["tab"]
        label = f"{nama}-{lang}"
        ctx, pg = h["masuk"](b, opts, url, lang, slug, h["tarikh"], h["emel"]["staf"], h["kata"])
        tajuk = {k: f"{h['awalan']}-{label}-{k}" for k in ("lulus", "tolak", "batal")}
        diambil: set[str] = set()
        for t in tajuk.values():
            diambil.add(tempah(pg, h["ketuk"], h["sel_bebas"], t, diambil))

        # Staf: My bookings shows the three as waiting; cancel one with two taps.
        buka(pg, f"{url}/{lang}/o/{slug}/saya")
        semua_menunggu = all(st["menunggu"] in baris(pg, t).inner_text() for t in tajuk.values())
        s.rekod(f"(k) {label} saya: 3 tempahan {st['menunggu']}", semua_menunggu, {"tajuk": list(tajuk.values())})
        semak_halaman(s, pg, f"{label}-saya", h["gambar"])
        r = baris(pg, tajuk["batal"])
        r.get_by_role("button", name=m["tempah"]["tindakan"]["batalTempahan"]).click()
        h["gambar"](pg, f"{label}-saya-sahkan-batal")
        r.get_by_role("button", name=m["tempah"]["tindakan"]["sahkanBatal"]).click()
        pg.wait_for_function("([t, st]) => [...document.querySelectorAll('li')].some(l => l.innerText.includes(t) "
                             "&& l.innerText.includes(st))", arg=[tajuk["batal"], st["dibatalkan"]], timeout=30_000)
        s.rekod(f"(k) {label} batal sendiri -> {st['dibatalkan']}", True, {})

        # Staf may not open Approvals: refusal, no rows of the run.
        buka(pg, f"{url}/{lang}/o/{slug}/kelulusan")
        teks = pg.inner_text("main")
        tolak = h["awalan"] not in teks and pg.locator("main li button").count() == 0
        s.rekod(f"(k) {label} staf /kelulusan ditolak, tiada baris", tolak, {"awal": teks[:120]})
        semak_halaman(s, pg, f"{label}-staf-kelulusan", h["gambar"])

        # Pentadbir (1440): approve one, reject one with a reason.
        ctx_p, pp = h["masuk"](b, lebar, url, lang, slug, h["tarikh"], h["emel"]["pentadbir"], h["kata"])
        buka(pp, f"{url}/{lang}/o/{slug}/kelulusan")
        semak_halaman(s, pp, f"1440-{lang}-kelulusan", h["gambar"])
        ti = m["tempah"]["tindakan"]
        baris(pp, tajuk["lulus"]).get_by_role("button", name=ti["lulus"], exact=True).click()
        # Approved: the row leaves "Waiting" (it may reappear under "Upcoming approved" with a cancel button only).
        pp.wait_for_function(TIADA_BUTANG_JS, arg=[tajuk["lulus"], ti["lulus"]], timeout=30_000)
        r = baris(pp, tajuk["tolak"])
        r.get_by_role("button", name=ti["tolak"], exact=True).click()
        sebab = f"{h['awalan']} sebab"
        r.locator("textarea").fill(sebab)
        h["gambar"](pp, f"1440-{lang}-tolak-sebab")
        r.get_by_role("button", name=ti["sahkanTolak"]).click()
        pp.wait_for_function(TIADA_BUTANG_JS, arg=[tajuk["tolak"], ti["tolak"]], timeout=30_000)
        h["gambar"](pp, f"1440-{lang}-kelulusan-selepas")
        ctx_p.close()

        # Staf sees the outcome and the reason.
        buka(pg, f"{url}/{lang}/o/{slug}/saya")
        t_lulus, t_tolak = baris(pg, tajuk["lulus"]).inner_text(), baris(pg, tajuk["tolak"]).inner_text()
        s.rekod(f"(k) {label} saya: {st['diluluskan']} + {st['ditolak']} dengan sebab",
                st["diluluskan"] in t_lulus and st["ditolak"] in t_tolak and sebab in t_tolak,
                {"lulus": t_lulus[:160], "tolak": t_tolak[:160]})
        semak_halaman(s, pg, f"{label}-saya-selepas", h["gambar"])
        ctx.close()


def jalan_selamat(s, b, h: dict) -> None:
    try:
        jalan(s, b, h)
    except Exception as e:  # a broken step is a failed check with its message, not a crash without cleanup
        s.rekod(f"(k) aliran kelulusan berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})


__all__ = ["jalan_selamat", "Path"]

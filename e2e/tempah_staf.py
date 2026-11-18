"""Staf flow and shell navigation of Tempah (task 20, R11) — WebKit, run from `tempah-bar-geometri.py --aliran staf`.

Phone faces (iPhone 13 ms, 320x640 en), signed in as staf through the sign-in form:
  (n) the skeleton navigation is a fixed bottom bar: its bottom == innerHeight (+-1 px), every link >= 44 px tall,
      only the items staf may use (day grid, my bookings), no horizontal overflow;
  (s) staf books a free slot in tab A; tab B, opened before that booking, tries the same slot -> the cell shows the
      clash label, the confirm button is disabled and the booking panel sits directly on top of the bottom bar;
  (s) staf taps "My bookings" in the bottom bar (the link becomes aria-current=page) and cancels the booking with two
      taps -> the row shows the cancelled status.
Wide face (1440x900), pentadbir: (r) the navigation is a left rail (not fixed, 240 px wide, at the left edge), the
  content column is <= 960 px wide, approvals and settings are listed.
Texts come from apps/tempah/mesej; titles start with the run's "e2e-<run>" prefix and are deleted by the caller.
"""

from __future__ import annotations

import json
from pathlib import Path

from playwright.sync_api import Page

TOL = 1.0

NAV_JS = """(label) => {
  const nav = document.querySelector(`nav[aria-label="${label}"]`);
  if (!nav) return null;
  const r = nav.getBoundingClientRect();
  const pautan = [...nav.querySelectorAll('a')].map(a => ({
    t: (a.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 40), h: Math.round(a.getBoundingClientRect().height),
    semasa: a.getAttribute('aria-current') === 'page' }));
  const kandungan = document.querySelector('main')?.parentElement ?? null;
  return { kedudukan: getComputedStyle(nav).position, atas: r.top, bawah: r.bottom, kiri: r.left, lebar: r.width,
           vh: innerHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
           lebarKandungan: kandungan ? kandungan.getBoundingClientRect().width : null, pautan };
}"""


def bulat(g: dict | None) -> dict | None:
    if g is None:
        return None
    return {k: round(v, 1) if isinstance(v, float) else v for k, v in g.items()}


def buka_grid(ctx, url: str, lang: str, slug: str, tarikh: str) -> Page:
    pg = ctx.new_page()
    pg.goto(f"{url}/{lang}/o/{slug}?tarikh={tarikh}", wait_until="networkidle", timeout=120_000)
    pg.wait_for_selector("tbody tr", timeout=60_000)
    pg.wait_for_function("() => Object.keys(document.querySelector('tbody button[aria-pressed]') ?? {})"
                         ".some(k => k.startsWith('__react'))", timeout=60_000)
    return pg


def semak_bawah(s, pg: Page, label: str, tab: dict, item_jangka: list[str]) -> dict | None:
    g = bulat(pg.evaluate(NAV_JS, tab["label"]))
    lulus = (
        g is not None
        and g["kedudukan"] == "fixed"
        and abs(g["bawah"] - g["vh"]) <= TOL
        and all(p["h"] >= 44 for p in g["pautan"])
        and [p["t"] for p in g["pautan"]] == item_jangka
        and g["sw"] <= g["cw"]
    )
    s.rekod(f"(n) {label} nav bawah, {len(item_jangka)} item, >= 44 px", lulus, g or {})
    return g


def jalan(s, b, h: dict) -> None:
    """`h` = helpers and data from the geometry script: masuk, ketuk, sel_bebas, label_konflik(lang), mesej(lang), url,
    slug, tarikh, emel, kata, awalan, peranti, gambar(pg, nama)."""
    url, slug, tarikh = h["url"], h["slug"], h["tarikh"]
    muka = [
        ("iphone13", "ms", dict(**h["peranti"]["iPhone 13"])),
        ("320", "en", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)),
    ]
    for nama, lang, opts in muka:
        m = h["mesej"](lang)
        tab, st, ti = m["tempah"]["tab"], m["status"], m["tempah"]["tindakan"]
        label = f"{nama}-{lang}"
        tajuk = f"{h['awalan']}-{label}-staf"
        ctx, pg = h["masuk"](b, opts, url, lang, slug, tarikh, h["emel"]["staf"], h["kata"])
        semak_bawah(s, pg, label, tab, [tab["hari"], tab["saya"]])
        h["gambar"](pg, f"{label}-grid")

        # Tab B is open before the booking exists: its grid still shows the slot as free.
        pg_b = buka_grid(ctx, url, lang, slug, tarikh)
        pg.evaluate("window.scrollTo(0, 0)")
        k = h["sel_bebas"](pg, 2)
        h["ketuk"](pg, k)
        pg.fill("form[aria-label] input", tajuk)
        pg.locator("form[aria-label] button[type=submit]").click()
        pg.wait_for_selector("form[aria-label]", state="detached", timeout=30_000)

        # Second attempt at the same slot from the stale tab.
        h["ketuk"](pg_b, k)
        pg_b.fill("form[aria-label] input", f"{tajuk}-2")
        pg_b.locator("form[aria-label] button[type=submit]").click()
        pg_b.wait_for_function(
            """([k, lbl]) => { const e = document.querySelector(`[data-sel="${k}"]`); return !!e && e.innerText.includes(lbl); }""",
            arg=[k, h["label_konflik"](lang)], timeout=30_000,
        )
        g = pg_b.evaluate(
            """(label) => { const panel = document.querySelector('[aria-live=polite]')?.parentElement;
                 const nav = document.querySelector(`nav[aria-label="${label}"]`);
                 const btn = panel?.querySelector('form button[type=submit]');
                 return { panelBawah: panel?.getBoundingClientRect().bottom ?? null,
                          navAtas: nav?.getBoundingClientRect().top ?? null, sahkanLumpuh: btn ? btn.disabled : null }; }""",
            tab["label"],
        )
        lulus = (g["panelBawah"] is not None and g["navAtas"] is not None
                 and abs(g["panelBawah"] - g["navAtas"]) <= TOL and g["sahkanLumpuh"] is True)
        s.rekod(f"(s) {label} cubaan kedua slot sama -> bertindih, panel atas nav", lulus, bulat(g))
        h["gambar"](pg_b, f"{label}-bertindih")
        pg_b.close()

        # My bookings through the bottom bar, then cancel with two taps.
        pg.locator(f'nav[aria-label="{tab["label"]}"] a', has_text=tab["saya"]).click()
        pg.wait_for_url(lambda u: u.split("?")[0].endswith("/saya"), timeout=60_000)
        pg.wait_for_load_state("networkidle")
        pg.wait_for_function("() => [...document.querySelectorAll('main button')].every(b => "
                             "Object.keys(b).some(k => k.startsWith('__react')))", timeout=60_000)
        g = semak_bawah(s, pg, f"{label}-saya", tab, [tab["hari"], tab["saya"]])
        semasa = [p["t"] for p in (g or {}).get("pautan", []) if p["semasa"]]
        s.rekod(f"(n) {label} pautan semasa = {tab['saya']}", semasa == [tab["saya"]], {"semasa": semasa})
        r = pg.locator("li", has=pg.locator(f"text={tajuk}")).last
        r.get_by_role("button", name=ti["batalTempahan"]).click()
        r.get_by_role("button", name=ti["sahkanBatal"]).click()
        pg.wait_for_function("([t, st]) => [...document.querySelectorAll('li')].some(l => l.innerText.includes(t) "
                             "&& l.innerText.includes(st))", arg=[tajuk, st["dibatalkan"]], timeout=30_000)
        s.rekod(f"(s) {label} batal dari Tempahan saya -> {st['dibatalkan']}", True, {"tajuk": tajuk})
        h["gambar"](pg, f"{label}-saya-batal")
        ctx.close()

    # Wide screen, pentadbir: left rail and the content column.
    # The pentadbir holds every permission, so the rail shows every item of konfig.json (count not hard-coded).
    bil_item = len(json.loads((Path(__file__).resolve().parents[1] / "apps/tempah/konfig.json").read_text())
                   ["tetapan"]["navigasi"])
    for lang in ("ms", "en"):
        tab = h["mesej"](lang)["tempah"]["tab"]
        ctx, pg = h["masuk"](b, dict(viewport={"width": 1440, "height": 900}), url, lang, slug, tarikh,
                             h["emel"]["pentadbir"], h["kata"])
        g = bulat(pg.evaluate(NAV_JS, tab["label"]))
        teks = " | ".join(p["t"] for p in (g or {}).get("pautan", []))
        lulus = (
            g is not None
            and g["kedudukan"] != "fixed"
            and abs(g["lebar"] - 240) <= TOL
            and abs(g["kiri"]) <= TOL
            and g["lebarKandungan"] is not None and g["lebarKandungan"] <= 960 + TOL
            and len(g["pautan"]) == bil_item
            and tab["kelulusan"] in teks and tab["tetapan"] in teks
            and g["sw"] <= g["cw"]
        )
        s.rekod(f"(r) 1440-{lang} rel kiri 240 px, kandungan <= 960 px, {bil_item} item", lulus, g or {})
        h["gambar"](pg, f"1440-{lang}-rel")
        ctx.close()


def jalan_selamat(s, b, h: dict) -> None:
    try:
        jalan(s, b, h)
    except Exception as e:  # a broken step is a failed check with its message, not a crash without cleanup
        s.rekod(f"(s) aliran staf berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})

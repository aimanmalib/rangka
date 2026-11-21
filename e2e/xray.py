#!/usr/bin/env python3
"""X-ray mode of Tempah and Hadir in WebKit (task P12b-8, spec rangka-teras R10).

One app per run (--app), three faces (iPhone 13, 320x640, 1440x900) and both languages. Per face and language a fresh
context visits, as admin of the first seed organisation: the app home page "/<lang>", "/<lang>/masuk" (before signing
in), then every organisation screen (tempah: "", /saya, /kelulusan, /laporan, /tetapan; hadir: "", /saya, /laporan,
/tetapan, /sesi/baharu). X-ray is turned on the way a user does it: on 1440 with the X key, on phones by tapping the toggle
in the top bar (aria-pressed must become "true"). Later screens rely on the sessionStorage carry-over, which is the
persistence check. Every wait is on an event: html[data-xray] present and the label set unchanged in 2 consecutive
animation frames (10 s cap). The in-page scripts are in e2e/xray_js.py.

Per screen, one Semakan line each, with its measurements:
  (a) html[data-xray] is set and every visible [data-rangka] element has a frame in the overlay (same count per key);
  (b) every full label reads "<rangka> · <name> · …<sesi> <id>…" with <id> == asal-usul.json kawasan[<key>].pertama.id, and
      the credits part, when shown, equals that session's kredit with 2 decimals; repeats read "<rangka> · <name>";
  (c) labels pairwise do not intersect, do not intersect the summary and lie inside the viewport;
  (d) the summary shows peratus.json[app].peratusRangka and 100 minus it, and no other percentage;
  (e) document scrollWidth <= clientWidth;
  (f) the overlay has pointer-events none and elementFromPoint at the centre of the first visible region is not inside it.
On the last screen X-ray is turned off (key or tap): no overlay, aria-pressed "false", html[data-xray] removed; after a
reload it is still off.

Nothing is written to the database; only sign-in sessions are created. Screenshots with X-ray on go to --gambar or
$AUTOPILOT_BUKTI_DIR as xray-<app>-<face>-<lang>-<screen>.png, else none.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/xray.py --app tempah|hadir [--url ...] [--muka all|ip13|320|1440] [--lang ms|en|both]
Default URL: http://localhost:3106 (tempah, or $TEMPAH_URL), http://localhost:3102 (hadir, or $HADIR_URL).
Account and password come from packages/teras/benih.json (first organisation, its first pentadbir); the label words from
packages/teras/mesej/<lang>.json "xray"; sessions, credits and percentages from packages/aplikasi/src/xray/*.json.
Final line: "xray <app>: <passed>/<total>". Exit code 1 when a check fails.
"""

from __future__ import annotations

import argparse
import os
import re
import sys
import time
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

from hadir_layout import AKAR, Semakan, baca_json, log_masuk
from xray_js import (ADA_HIDUP_JS, DUA_BINGKAI_JS, HIDUP_JS, KEADAAN_JS, LEPAS_FOKUS_JS, MATI_JS, TOGOL, TOGOL_HIDRAT_JS,
                     UKUR_JS)

EPS = 0.01

APLIKASI = {
    "tempah": {"url": "http://localhost:3106", "env": "TEMPAH_URL", "org": ["", "/saya", "/kelulusan", "/laporan", "/tetapan"]},
    "hadir": {"url": "http://localhost:3102", "env": "HADIR_URL", "org": ["", "/saya", "/laporan", "/tetapan", "/sesi/baharu"]},
}


def muat_data(app: str) -> dict:
    benih = baca_json(AKAR / "packages/teras/benih.json")
    org = benih["organisasi"][0]
    xr = AKAR / "packages/aplikasi/src/xray"
    return {
        "slug": org["slug"],
        "admin": next(a["emel"] for a in org["ahli"] if a["peranan"] == "pentadbir"),
        "kata": benih["kataLaluanDemo"],
        "asal": baca_json(xr / "asal-usul.json")["kawasan"],
        "peratus": baca_json(xr / "peratus.json")[app]["peratusRangka"],
        "mesej": {l: baca_json(AKAR / f"packages/teras/mesej/{l}.json")["xray"] for l in ("ms", "en")},
    }


def senarai_skrin(app: str, lang: str, slug: str) -> list[tuple[str, str]]:
    """(screen name, path) in visiting order: home and sign-in first (signed out), then the organisation screens."""
    skrin = [("laman", f"/{lang}"), ("masuk", f"/{lang}/masuk")]
    for laluan in APLIKASI[app]["org"]:
        skrin.append((laluan.strip("/").replace("/", "-") or "utama", f"/{lang}/o/{slug}{laluan}"))
    return skrin


def bertindih(a: dict, b: dict) -> bool:
    return (min(a["kanan"], b["kanan"]) - max(a["kiri"], b["kiri"]) > EPS
            and min(a["bawah"], b["bawah"]) - max(a["atas"], b["atas"]) > EPS)


def periksa_label(l: dict, m: dict, asal: dict) -> tuple[str, str | None]:
    """('penuh' | 'pendek', problem or None) for one label of the overlay."""
    kunci = l["kunci"]
    nama = m["kawasan"].get(kunci)
    if nama is None:
        return "pendek", f"kunci {kunci!r} tiada dalam mesej xray.kawasan"
    awal = f"{m['label']['rangka']} · {nama}"
    teks = l["teks"]
    if teks == awal:
        return "pendek", None
    sesi, kredit = re.escape(m["label"]["sesi"]), re.escape(m["label"]["kredit"])
    cocok = re.fullmatch(re.escape(awal) + rf" · (?:.+? · )?{sesi} (\S+)(?: · (\d[\d.,\s]*) {kredit})?", teks)
    if cocok is None:
        return "pendek", f"bentuk label tidak dikenali: {teks!r}"
    asal_k = asal.get(kunci)
    if asal_k is None:
        return "penuh", f"label penuh tetapi {kunci!r} tiada dalam asal-usul.json: {teks!r}"
    pertama = asal_k["pertama"]
    if cocok.group(1) != pertama["id"]:
        return "penuh", f"sesi {cocok.group(1)!r} != {pertama['id']!r} dalam {teks!r}"
    if cocok.group(2) is not None:
        p = re.fullmatch(r"(\d[\d.,]*)[.,](\d{2})", re.sub(r"\s", "", cocok.group(2)))
        if p is None:
            return "penuh", f"kredit bukan 2 titik perpuluhan: {cocok.group(2)!r}"
        sen = int(re.sub(r"[.,]", "", p.group(1))) * 100 + int(p.group(2))
        if pertama["kredit"] is None or sen != round(pertama["kredit"] * 100):
            return "penuh", f"kredit {cocok.group(2)!r} != {pertama['kredit']!r} dalam {teks!r}"
    return "penuh", None


def semak_skrin(s: Semakan, pg: Page, tag: str, nama: str, status: int | None, lang: str, data: dict, face: str,
                app: str, d: Path | None) -> None:
    o = pg.evaluate(UKUR_JS)
    m = data["mesej"][lang]
    t = f"{tag} {nama}"

    jangka, dapat = o["kawasan"], o["bingkai"]
    beza = {k: [jangka.get(k, 0), dapat.get(k, 0)] for k in sorted({*jangka, *dapat}) if jangka.get(k, 0) != dapat.get(k, 0)}
    s.rekod(f"(a) {t} html[data-xray], satu bingkai bagi setiap [data-rangka] kelihatan",
            bool(o["hidup"] and o["stabil"] and status is not None and status < 400 and sum(jangka.values()) > 0 and not beza),
            {"status": status, "hidup": o["hidup"], "stabil": o["stabil"], "masaMs": o["masaMs"],
             "kawasan": sum(jangka.values()), "bingkai": sum(dapat.values()), "beza[jangka,dapat]": beza})

    jenis, masalah = {"penuh": 0, "pendek": 0}, []
    for l in o["label"]:
        j, ralat = periksa_label(l, m, data["asal"])
        jenis[j] += 1
        if ralat:
            masalah.append(ralat)
    s.rekod(f"(b) {t} label penuh: rangka · nama · sesi <id> (+ kredit)", len(o["label"]) > 0 and not masalah,
            {"label": len(o["label"]), **jenis, "masalah": masalah[:5]})

    label, ring = o["label"], o["ringkasan"]
    pasang = [[i, j] for i in range(len(label)) for j in range(i + 1, len(label)) if bertindih(label[i], label[j])]
    atas_ring = [i for i, l in enumerate(label) if ring is not None and bertindih(l, ring)]
    luar = [i for i, l in enumerate(label) if l["kiri"] < -EPS or l["kanan"] > o["vw"] + EPS]
    s.rekod(f"(c) {t} label tidak bertindih, tidak menindih ringkasan, dalam viewport",
            not pasang and not atas_ring and not luar,
            {"label": len(label), "innerWidth": o["vw"], "bertindih": pasang[:5], "atasRingkasan": atas_ring,
             "luarViewport": luar})

    r = data["peratus"]
    nombor = [int(x) for x in re.findall(r"(\d+)\s*%", ring["teks"])] if ring is not None else []
    s.rekod(f"(d) {t} ringkasan {r} % rangka dan {100 - r} % {app}", ring is not None and set(nombor) == {r, 100 - r},
            {"dijangka": sorted({r, 100 - r}), "dalamRingkasan": nombor, "ada": ring is not None})

    s.rekod(f"(e) {t} tiada limpahan mendatar", o["sw"] <= o["cw"], {"scrollWidth": o["sw"], "clientWidth": o["cw"]})

    pusat = o["pusat"]
    s.rekod(f"(f) {t} lapisan pointer-events none, klik menembusi",
            bool(o["ptrLapisan"] == "none" and o["ptrRingkasan"] in ("none", None) and pusat is not None and pusat["ada"]
                 and not pusat["dalamLapisan"]),
            {"lapisan": o["ptrLapisan"], "ringkasan": o["ptrRingkasan"],
             "elementFromPoint": None if pusat is None else {"tag": pusat["tag"], "dalamLapisan": pusat["dalamLapisan"]}})

    if d is not None:
        pg.screenshot(path=str(d / f"xray-{app}-{face}-{lang}-{nama}.png"))


def hidupkan(s: Semakan, pg: Page, tag: str, telefon: bool) -> None:
    """Turn X-ray on as a user does: tap the toggle on a phone, press X on a wide screen."""
    ada_togol = True
    try:
        pg.wait_for_function(TOGOL_HIDRAT_JS, timeout=30_000)
    except Exception:
        ada_togol = False
    pg.evaluate(LEPAS_FOKUS_JS)
    ketik = telefon and ada_togol
    if ketik:
        pg.locator(TOGOL).first.tap()
    else:
        pg.keyboard.press("x")
    try:
        pg.wait_for_function(ADA_HIDUP_JS, timeout=10_000 if ketik else 5_000)
    except Exception:
        if not ketik and not pg.evaluate(ADA_HIDUP_JS):
            pg.keyboard.press("x")  # the key listener attaches after hydration; retried once, only while still off
    try:
        pg.wait_for_function(HIDUP_JS if ada_togol else ADA_HIDUP_JS, timeout=10_000)
    except Exception:
        pass
    k = pg.evaluate(KEADAAN_JS)
    # On a phone the toggle must exist and read aria-pressed "true"; on a wide screen it must when it is there.
    lulus = k["xray"] and (k["aria"] == "true" if (telefon or ada_togol) else True)
    s.rekod(f"(on) {tag} hidupkan dengan {'ketik togol' if ketik else 'kekunci X'}, aria-pressed benar", lulus,
            {"togolAda": ada_togol, "html[data-xray]": k["xray"], "aria-pressed": k["aria"]})
    if not k["xray"]:
        raise RuntimeError("X-ray tidak hidup; skrin berikut tidak boleh disemak")


def matikan(s: Semakan, pg: Page, tag: str, telefon: bool) -> None:
    """Turn X-ray off on the current screen, then reload: it stays off."""
    pg.evaluate(LEPAS_FOKUS_JS)
    if telefon:
        pg.locator(TOGOL).first.tap()
    else:
        pg.keyboard.press("x")
    try:
        pg.wait_for_function(MATI_JS, timeout=10_000)
    except Exception:
        pass
    k = pg.evaluate(KEADAAN_JS)
    mati = not k["xray"] and k["lapisan"] == 0 and k["ringkasan"] == 0
    s.rekod(f"(off) {tag} matikan dengan {'ketik togol' if telefon else 'kekunci X'}: tiada lapisan, aria-pressed false",
            mati and (k["aria"] == "false" or (k["aria"] is None and not telefon)), k)
    pg.reload(wait_until="networkidle", timeout=120_000)
    try:
        pg.wait_for_function(TOGOL_HIDRAT_JS, timeout=30_000)
    except Exception:
        pass
    pg.evaluate(DUA_BINGKAI_JS)
    k = pg.evaluate(KEADAAN_JS)
    s.rekod(f"(off) {tag} muat semula: kekal mati",
            not k["xray"] and k["lapisan"] == 0 and k["ringkasan"] == 0 and k["aria"] in ("false", None), k)


def jalan_muka(s: Semakan, b, app: str, url: str, face: str, opts: dict, telefon: bool, lang: str, data: dict,
               d: Path | None) -> None:
    tag = f"{app} {face}-{lang}"
    ctx = b.new_context(**opts)
    pg = ctx.new_page()
    try:
        skrin = senarai_skrin(app, lang, data["slug"])
        for n, (nama, laluan) in enumerate(skrin):
            try:
                resp = pg.goto(f"{url}{laluan}", wait_until="networkidle", timeout=120_000)
                if n == 0:
                    hidupkan(s, pg, tag, telefon)
                semak_skrin(s, pg, tag, nama, resp.status if resp else None, lang, data, face, app, d)
                if nama == "masuk":
                    log_masuk(pg, data["admin"], data["kata"])
                    pg.wait_for_load_state("networkidle")
                if n == len(skrin) - 1:
                    matikan(s, pg, tag, telefon)
            except Exception as e:  # a broken screen is a failed check with its message; the next screen still runs
                s.rekod(f"skrin {tag} {nama} berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})
                if n == 0:
                    break
    finally:
        ctx.close()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--app", required=True, choices=sorted(APLIKASI))
    ap.add_argument("--url", default=None)
    ap.add_argument("--muka", default="all", choices=["all", "ip13", "320", "1440"])
    ap.add_argument("--lang", default="both", choices=["ms", "en", "both"])
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    a = ap.parse_args()
    url = (a.url or os.environ.get(APLIKASI[a.app]["env"]) or APLIKASI[a.app]["url"]).rstrip("/")
    data = muat_data(a.app)
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    bahasa = ["ms", "en"] if a.lang == "both" else [a.lang]
    s = Semakan()
    mula = time.time()
    with sync_playwright() as p:
        b = p.webkit.launch()
        muka = [
            ("ip13", dict(**p.devices["iPhone 13"]), True),
            ("320", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True), True),
            ("1440", dict(viewport={"width": 1440, "height": 900}), False),
        ]
        for face, opts, telefon in muka:
            if a.muka in ("all", face):
                for lang in bahasa:
                    jalan_muka(s, b, a.app, url, face, opts, telefon, lang, data, d)
        b.close()
    print(f"masa {round(time.time() - mula)} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    print(f"xray {a.app}: {s.n - len(s.gagal)}/{s.n}", flush=True)
    return 1 if s.gagal else 0


if __name__ == "__main__":
    sys.exit(main())

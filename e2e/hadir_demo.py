#!/usr/bin/env python3
"""The 10-second demo on Hadir (demo spec task 17, R1 R3) — WebKit, a real form POST, no password typed.

Faces: iPhone 13 (ms) and 320x640 (en), a fresh browser context and a fresh client address (x-forwarded-for in
198.51.100.0/24; printed) for each. Per face, each check is printed as LULUS/GAGAL with measurements:
  (a) from /<lang>/masuk?demo=1 the admin button (kunci `admin`) lands on the org home of a NEW tenant: exactly one new
      `demo_organisasi` row of this app, its slug is the one in the URL, press -> home within --bajet-s;
  (b) no horizontal overflow on the org home;
  (c) staf-side UI: the demo admin opens a sesi through the form (title `e2e-demo-<run>-<face>`) and lands on its projector;
  (d) the projector shows a kod of the sesi's `panjang_kod` digits that is one of the stored codes of that sesi, and the
      sesi belongs to the new tenant's organisation;
  (e) no horizontal overflow on the projector page.
Button texts, the slug prefix and the button keys come from the repo (packages/aplikasi/demo.lalai.json, packages/teras/mesej).
Cleanup: `pnpm demo:set-semula` on the same database at the end and on SIGTERM (it deletes EVERY demo tenant of it).
Screenshots (--gambar or $AUTOPILOT_BUKTI_DIR): demo-hadir-<face>-<step>.png.

Usage (the dev server must run with RANGKA_DEMO_RAHSIA of at least 32 characters on that same database):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_demo.py --db <db> [--url http://localhost:3102] [--bajet-s 30]
URL also from HADIR_URL, database from RANGKA_DB. Exit 2 when the database has no `demo_organisasi` table.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from demo_asas import (AKAR, Semakan, baca_json, foto, id_tenan, jalan_demo, konteks_demo, langkah, limpah, tanya_ro,
                       tekan_demo, tenan_baharu)
from hadir_aliran import kod_projektor, muka
from hadir_asas import baris_sesi, buka_sesi, kod_db


def aliran(s: Semakan, b, a: argparse.Namespace, d: Path | None, run: int, label: str, lang: str, opts: dict) -> None:
    ctx, _ip = konteks_demo(b, opts, label)
    try:
        pg = ctx.new_page()
        sebelum = id_tenan(a.db)
        pg.goto(f"{a.url}/{lang}/masuk?demo=1", wait_until="networkidle", timeout=120_000)
        slug, saat = tekan_demo(pg, lang, "admin", a.bajet_s)
        pg.wait_for_load_state("networkidle")
        baru = tenan_baharu(a.db, sebelum)
        s.rekod(f"(a) {label} tekan admin -> rumah organisasi tenan baharu (tepat satu baris demo_organisasi)",
                len(baru) == 1 and baru[0]["slug"] == slug and baru[0]["aplikasi"] == "hadir" and saat <= a.bajet_s,
                {"slug": slug, "saat": saat, "bajet_s": a.bajet_s, "baris_baharu": len(baru),
                 "aplikasi": [x["aplikasi"] for x in baru], "slug_db": [x["slug"] for x in baru]})
        if len(baru) != 1:
            return
        sw, cw = limpah(pg)
        s.rekod(f"(b) {label} rumah organisasi tanpa limpahan mendatar", sw <= cw, {"sw": sw, "cw": cw})
        foto(pg, d, f"demo-hadir-{label}-a-rumah")

        m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
        tajuk = f"e2e-demo-{run}-{label}"
        sid = buka_sesi(s, pg, lang, slug, a.url, m, tajuk, label, tanda="c")
        if sid is None:
            return
        panjang = baris_sesi(a.db, sid)["panjang_kod"]
        kod = kod_projektor(pg, panjang, set())
        simpan = kod_db(a.db, sid)
        milik = tanya_ro(a.db, "SELECT organisasi_id FROM sesi_hadir WHERE id = ?", sid)
        s.rekod(f"(d) {label} projektor: kod {panjang} digit yang tersimpan untuk sesi itu, sesi dalam tenan baharu",
                len(kod) == panjang and kod.isdigit() and kod in simpan and milik == [(baru[0]["id"],)],
                {"panjang_kod": panjang, "digit_dipaparkan": len(kod), "dipaparkan_ialah_tersimpan": kod in simpan,
                 "kod_tersimpan": len(simpan), "sesi_dalam_tenan": milik == [(baru[0]["id"],)]})
        sw, cw = limpah(pg)
        s.rekod(f"(e) {label} projektor tanpa limpahan mendatar", sw <= cw, {"sw": sw, "cw": cw})
        foto(pg, d, f"demo-hadir-{label}-d-projektor")
    finally:
        ctx.close()


def semak(s: Semakan, b, p, a: argparse.Namespace, d: Path | None, run: int) -> None:
    for label, lang, opts in muka(p):
        langkah(s, f"aliran {label}", lambda: aliran(s, b, a, d, run, label, lang, opts))


def main() -> int:
    return jalan_demo(__doc__, "http://localhost:3102", "HADIR_URL", semak)


if __name__ == "__main__":
    sys.exit(main())

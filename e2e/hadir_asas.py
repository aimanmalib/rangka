"""Shared runner of the Hadir WebKit suites that create `e2e-` sesi (hadir_sesi.py, hadir_paparan.py).

One place for: argument parsing, the SIGTERM cleanup, the face loop (a broken face becomes a failed check, the cleanup
still runs), and the summary with the exit code.
"""

from __future__ import annotations

import argparse
import os
import signal
import sys
import time
from pathlib import Path
from typing import Callable

from playwright.sync_api import sync_playwright

from hadir_layout import AKAR, Semakan, baca_json


def muka_biasa(p) -> list[tuple[str, str, dict]]:
    """The three faces both suites share: iPhone 13 (ms), 320x640 (en), 1440x900 (ms)."""
    return [
        ("iphone13-ms", "ms", dict(**p.devices["iPhone 13"])),
        ("320-en", "en", dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)),
        ("1440-ms", "ms", dict(viewport={"width": 1440, "height": 900})),
    ]


def jalan_suite(
    huraian: str,
    bersih: Callable[[Path], int],
    bina_muka: Callable[[object], list[tuple[str, str, dict]]],
    semak_muka: Callable[..., None],
    tambah_arg: Callable[[argparse.ArgumentParser], None] | None = None,
) -> int:
    """Run `semak_muka(s, b, opts, label, lang, a, benih, d, run)` for every face of `bina_muka(playwright)`.

    `bersih(db)` deletes the e2e rows and returns how many sesi it removed; it runs first, at the end and on SIGTERM.
    `tambah_arg(parser)` adds the suite's own arguments.
    """
    ap = argparse.ArgumentParser(description=huraian, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default=os.environ.get("HADIR_URL", "http://localhost:3102"))
    ap.add_argument("--db", default=os.environ.get("HADIR_DB", str(AKAR / "state" / "rangka.db")))
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    if tambah_arg is not None:
        tambah_arg(ap)
    a = ap.parse_args()
    benih = baca_json(AKAR / "packages/teras/benih.json")
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    db = Path(a.db)

    def pada_sigterm(_signum, _frame) -> None:
        print(f"SIGTERM: {bersih(db)} sesi e2e dipadam", flush=True)
        sys.exit(143)

    signal.signal(signal.SIGTERM, pada_sigterm)
    s = Semakan()
    mula = time.time()
    run = int(mula)
    try:
        print(f"sesi e2e lama dipadam: {bersih(db)}", flush=True)
        with sync_playwright() as p:
            b = p.webkit.launch()
            for label, lang, opts in bina_muka(p):
                try:
                    semak_muka(s, b, opts, label, lang, a, benih, d, run)
                except Exception as e:  # a broken step is a failed check with its message, and the cleanup still runs
                    s.rekod(f"aliran {label} berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})
            b.close()
    finally:
        print(f"sesi e2e dipadam: {bersih(db)}", flush=True)
    print(f"masa {round(time.time() - mula)} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    return 1 if s.gagal else 0

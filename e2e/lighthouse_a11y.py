#!/usr/bin/env python3
"""Lighthouse accessibility check of Hadir and Tempah (build phase P11: score >= 90 on every page) — Chromium + Lighthouse CLI.

One app per run (`--app hadir|tempah`). Signs in through the real form (/ms/masuk) as the demo pentadbir and the demo pengguna
of the demo organisation, hands the session cookies to Lighthouse (`--extra-headers`), and audits every page of PAGES below in
BM and EN, plus the sign-in page without a cookie. Mobile form factor, accessibility category only. Per page one line:
score, role, path, and the failed binary audits with their item counts. A report that is missing or unreadable is a failed page
with the reason. Last line: `pages N · below MIN M · lowest S`; exit 1 when a page is below --min (default 90) or failed.
Hadir: pentadbir opens one sesi through the form (title with the e2e prefix) so the sesi, projector and check-in pages are
audited while it is OPEN; it is deleted with `bersihkan` of hadir_sesi.py before, at the end and on SIGTERM.
Reports (JSON) go to --keluar, or to a temporary folder that is removed at the end (never inside the repo).

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/lighthouse_a11y.py --app hadir [--url http://localhost:3102] [--db state/rangka.db]
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/lighthouse_a11y.py --app tempah [--url http://localhost:3106] [--min 90]
URL from HADIR_URL / TEMPAH_URL, database from HADIR_DB / TEMPAH_DB, Lighthouse from LIGHTHOUSE_BIN, Chromium from CHROME_PATH.
The Lighthouse CLI is a host tool (Lighthouse 12; on this host ~/.cache/rangka-lh/node_modules/.bin/lighthouse), not run in CI.
Accounts and password come from packages/teras/benih.json; the organisation slug from apps/tempah/konfig.json tetapan.demo.slug.
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import BrowserContext, sync_playwright

from hadir_layout import AKAR, Semakan, baca_json, log_masuk
from hadir_asas import buka_sesi
from hadir_sesi import AWALAN, bersihkan

# Pages per app and role. `{sesi}` is the id of the open e2e sesi. "" is the organisation home. Paths follow the route folders.
PAGES: dict[str, dict[str, list[str]]] = {
    "hadir": {
        "pentadbir": ["", "/sesi/baharu", "/sesi/{sesi}", "/sesi/{sesi}/paparan", "/saya", "/tetapan", "/laporan"],
        "pengguna": ["", "/saya", "/hadir/{sesi}", "/tetapan"],
    },
    "tempah": {
        "pentadbir": ["", "/saya", "/kelulusan", "/tetapan", "/laporan"],
        "pengguna": ["", "/saya"],
    },
}
LALAI_URL = {"hadir": ("HADIR_URL", "http://localhost:3102"), "tempah": ("TEMPAH_URL", "http://localhost:3106")}
LANGS = ("ms", "en")
TAMAT_S = 240


def cari_chrome() -> str | None:
    calon = sorted(glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome")),
                   key=lambda p: int(p.split("chromium-")[1].split("/")[0]) if p.split("chromium-")[1].split("/")[0].isdigit() else 0)
    return calon[-1] if calon else None


def akaun(benih: dict, slug: str, peranan: str) -> str:
    org = next(o for o in benih["organisasi"] if o["slug"] == slug)
    return next(a["emel"] for a in org["ahli"] if a["peranan"] == peranan)


def tajuk_cookie(ctx: BrowserContext, url: str) -> str:
    return "; ".join(f"{c['name']}={c['value']}" for c in ctx.cookies(url))


def audit(a, cookie: str | None, url: str, fail: Path, chrome: str) -> tuple[float | None, list[str], str | None]:
    """Run Lighthouse on one URL; returns (score 0-100, failed binary audits as 'id×n', error reason)."""
    cmd = [a.lighthouse, url, "--only-categories=accessibility", "--output=json", f"--output-path={fail}", "--quiet",
           "--chrome-flags=--headless=new --no-sandbox"]
    if cookie:
        cmd.append(f"--extra-headers={json.dumps({'Cookie': cookie})}")
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=TAMAT_S, env={**os.environ, "CHROME_PATH": chrome})
    except (subprocess.TimeoutExpired, OSError) as e:
        return None, [], f"{type(e).__name__}: {str(e)[:120]}"
    try:
        lap = json.loads(fail.read_text())
        skor = lap["categories"]["accessibility"]["score"]
        if skor is None:
            raise ValueError(str(lap.get("runtimeError", {}).get("message", "score null"))[:150])
    except (OSError, ValueError, KeyError, TypeError) as e:
        return None, [], f"laporan tiada/tidak boleh dibaca ({type(e).__name__}: {str(e)[:100]}; kod {r.returncode}; {r.stderr.strip()[-120:]})"
    gagal = [f"{k}×{len((v.get('details') or {}).get('items', []))}" for k, v in lap["audits"].items()
             if v.get("scoreDisplayMode") == "binary" and v.get("score") == 0]
    return round(skor * 100), gagal, None


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--app", required=True, choices=sorted(PAGES))
    ap.add_argument("--url")
    ap.add_argument("--db")
    ap.add_argument("--min", type=int, default=90, dest="minimum")
    ap.add_argument("--lighthouse", default=os.environ.get("LIGHTHOUSE_BIN", "lighthouse"))
    ap.add_argument("--chrome", default=os.environ.get("CHROME_PATH") or cari_chrome())
    ap.add_argument("--keluar")
    a = ap.parse_args()
    env_url, lalai_url = LALAI_URL[a.app]
    url = (a.url or os.environ.get(env_url, lalai_url)).rstrip("/")
    db = Path(a.db or os.environ.get(f"{a.app.upper()}_DB", str(AKAR / "state" / "rangka.db")))
    if not a.chrome:
        print("GAGAL: Chromium tidak dijumpai (--chrome / CHROME_PATH)")
        return 1
    if a.keluar and AKAR in Path(a.keluar).resolve().parents:
        print("GAGAL: --keluar tidak boleh di dalam repo")
        return 1
    keluar = Path(a.keluar) if a.keluar else Path(tempfile.mkdtemp(prefix="rangka-lh-"))
    keluar.mkdir(parents=True, exist_ok=True)
    benih = baca_json(AKAR / "packages/teras/benih.json")
    slug = baca_json(AKAR / "apps/tempah/konfig.json")["tetapan"]["demo"]["slug"]
    kata = benih["kataLaluanDemo"]
    msg = baca_json(AKAR / f"apps/{a.app}/mesej/ms.json")
    hadir = a.app == "hadir"

    def bersih() -> None:
        if hadir:
            bersihkan(db)

    def pada_sigterm(_s, _f) -> None:
        bersih()
        sys.exit(143)

    signal.signal(signal.SIGTERM, pada_sigterm)
    hasil: list[tuple[int | None, str, str, list[str], str | None]] = []
    try:
        bersih()
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path=a.chrome, args=["--no-sandbox"])
            sesi_id: str | None = None
            cookies: dict[str, str] = {}
            ctxs = []
            for peranan in ("pentadbir", "pengguna"):
                ctx = b.new_context()
                ctxs.append(ctx)
                pg = ctx.new_page()
                pg.goto(f"{url}/ms/masuk", wait_until="networkidle", timeout=120_000)
                log_masuk(pg, akaun(benih, slug, peranan), kata)
                pg.wait_for_load_state("networkidle")
                if hadir and peranan == "pentadbir":
                    sesi_id = buka_sesi(Semakan(), pg, "ms", slug, url, msg, f"{AWALAN}lh-{os.getpid()}", "lighthouse")
                    if sesi_id is None:
                        raise RuntimeError("sesi e2e tidak dapat dibuka")
                cookies[peranan] = tajuk_cookie(ctx, url)
            semua = [("tanpa-sesi", "", f"/{lg}/masuk", None) for lg in LANGS]
            for peranan, laluan in PAGES[a.app].items():
                for lg in LANGS:
                    for l in laluan:
                        semua.append((peranan, cookies[peranan], f"/{lg}/o/{slug}{l.format(sesi=sesi_id)}", None))
            for i, (peranan, cookie, jalan, _) in enumerate(semua):
                skor, gagal, ralat = audit(a, cookie or None, f"{url}{jalan}", keluar / f"{i:02d}.json", a.chrome)
                hasil.append((skor, peranan, jalan, gagal, ralat))
                print(f"{'GAGAL' if skor is None else skor:>5} {peranan:<10} {jalan} "
                      f"{' '.join(gagal) if skor is not None else ralat}", flush=True)
            for c in ctxs:
                c.close()
            b.close()
    except Exception as e:
        print(f"GAGAL: aliran berhenti: {type(e).__name__}: {str(e)[:300]}", flush=True)
        hasil.append((None, "-", "-", [], f"aliran berhenti: {type(e).__name__}"))
    finally:
        bersih()
        if not a.keluar:
            shutil.rmtree(keluar, ignore_errors=True)
    skor_ada = [h[0] for h in hasil if h[0] is not None]
    bawah = sum(1 for h in hasil if h[0] is None or h[0] < a.minimum)
    print(f"pages {len(hasil)} · below {a.minimum} {bawah} · lowest {min(skor_ada) if skor_ada else 'tiada'}")
    return 1 if bawah else 0


if __name__ == "__main__":
    sys.exit(main())

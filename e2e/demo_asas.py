"""Shared helpers of the demo e2e suites (tempah_demo.py, hadir_demo.py; task 18 reuses them) — WebKit.

One place for: argument parsing (`--url`, `--db`, `--gambar`, `--bajet-s`), the refusal when the database has no demo tables,
the demo settings and button texts read from the repo (never typed here), one random client address per browser context,
pressing a demo button (a real form POST), read-only queries on `demo_organisasi`, and the cleanup `pnpm demo:set-semula`.

The client address: every context sends `x-forwarded-for: <address from 198.51.100.0/24>` (the documentation range). The
route takes the last entry as the peer; it is not a trusted proxy, so it is the client address and a new run never meets
the per-address start limit of an earlier one.
Cleanup runs at the end and on SIGTERM, not at the start. It deletes EVERY demo tenant of the database (idempotent, D6).
"""

from __future__ import annotations

import argparse
import os
import random
import re
import signal
import sqlite3
import subprocess
import sys
import time
from contextlib import closing
from pathlib import Path
from typing import Callable
from urllib.parse import urlparse

from playwright.sync_api import BrowserContext, Page, sync_playwright
from playwright.sync_api import TimeoutError as TamatMasa

from hadir_aliran import LIMPAH_JS
from hadir_daftar import tunggu
from hadir_layout import AKAR, Semakan, baca_json

BORANG_MULA = "form[action='/api/demo/mula']"
RC_TIADA_JADUAL = 2
_TERPAKAI: set[str] = set()

__all__ = ["tunggu", "Semakan", "AKAR", "baca_json"]  # re-exported for the suites


def tetapan_demo() -> dict:
    return baca_json(AKAR / "packages/aplikasi/demo.lalai.json")["demo"]


def tetapan_demo_app(aplikasi: str) -> dict:
    """The settings the app loads: the defaults file, overridden by `tetapan.tetapanDemo` of apps/<aplikasi>/konfig.json
    (`had` merges key by key, every other key replaces: the rule of `gabungDemo` in packages/aplikasi/src/demo/tetapan.ts)."""
    nilai = tetapan_demo()
    ganti = baca_json(AKAR / f"apps/{aplikasi}/konfig.json").get("tetapan", {}).get("tetapanDemo") or {}
    had = {**nilai["had"], **ganti.get("had", {})}
    return {**nilai, **{k: v for k, v in ganti.items() if k != "had"}, "had": had}


def asal_url(url: str) -> str:
    """`scheme://host[:port]` of a URL: the value of the `Origin` header a browser sends from that site."""
    u = urlparse(url)
    return f"{u.scheme}://{u.netloc}"


def mesej_teras(lang: str, kunci: str, **param: object) -> str:
    """A message of packages/teras/mesej/<lang>.json by dotted key, with `{name}` placeholders filled."""
    nilai = baca_json(AKAR / f"packages/teras/mesej/{lang}.json")
    for bahagian in kunci.split("."):
        nilai = nilai[bahagian]
    for k, v in param.items():
        nilai = nilai.replace("{" + k + "}", str(v))
    return nilai


def teks_butang(lang: str, kunci: str, aplikasi: str | None = None) -> str:
    """The visible text of the button `kunci`: its label key looked up in packages/teras/mesej/<lang>.json.
    `aplikasi`: the buttons of that app (its konfig.json override included); without it, the defaults file."""
    senarai = (tetapan_demo_app(aplikasi) if aplikasi else tetapan_demo())["butang"]
    butang = next(b for b in senarai if b["kunci"] == kunci)
    nilai = baca_json(AKAR / f"packages/teras/mesej/{lang}.json")
    for bahagian in butang["label"].split("."):
        nilai = nilai[bahagian]
    return nilai


def _db_lalai() -> str:
    if os.environ.get("RANGKA_DB"):
        return os.environ["RANGKA_DB"]
    url = os.environ.get("RANGKA_DB_URL", "")
    return url[5:] if url.startswith("file:") else str(AKAR / "state" / "rangka.db")


def baca_hujah(huraian: str, url_lalai: str, env_url: str,
               tambah: Callable[[argparse.ArgumentParser], None] | None = None) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description=huraian, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default=os.environ.get(env_url, url_lalai))
    if tambah is not None:
        tambah(ap)
    ap.add_argument("--db", default=_db_lalai())
    ap.add_argument("--gambar", default=os.environ.get("AUTOPILOT_BUKTI_DIR"))
    ap.add_argument("--bajet-s", type=float, default=30.0,
                    help="seconds from pressing the button to the org home (a dev server compiles on the first hit)")
    a = ap.parse_args()
    a.db = Path(a.db).resolve()
    return a


# ---- read-only database access ------------------------------------------------------------------------------------

def tanya_ro(db: Path, sql: str, *arg) -> list[tuple]:
    with closing(sqlite3.connect(f"file:{db.as_posix()}?mode=ro", uri=True, timeout=30)) as c:
        return c.execute(sql, arg).fetchall()


def ada_jadual_demo(db: Path) -> bool:
    try:
        return bool(tanya_ro(db, "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'demo_organisasi'"))
    except sqlite3.Error:
        return False


def bil_tenan(db: Path) -> int:
    return tanya_ro(db, "SELECT count(*) FROM demo_organisasi")[0][0]


def id_tenan(db: Path) -> set[str]:
    return {r[0] for r in tanya_ro(db, "SELECT organisasi_id FROM demo_organisasi")}


def tenan_baharu(db: Path, sebelum: set[str]) -> list[dict]:
    """The demo tenants whose organisation id is not in `sebelum` (a set taken with `id_tenan`)."""
    baris = tanya_ro(db, "SELECT d.organisasi_id, o.slug, d.aplikasi FROM demo_organisasi d "
                         "JOIN organisasi o ON o.id = d.organisasi_id")
    return [{"id": r[0], "slug": r[1], "aplikasi": r[2]} for r in baris if r[0] not in sebelum]


# ---- browser helpers ----------------------------------------------------------------------------------------------

def alamat_rawak() -> str:
    while True:
        ip = f"198.51.100.{random.randint(1, 254)}"
        if ip not in _TERPAKAI:
            _TERPAKAI.add(ip)
            return ip


def konteks_demo(b, opts: dict, label: str, ip: str | None = None) -> tuple[BrowserContext, str]:
    """A context whose requests all carry its own client address in `x-forwarded-for` (printed).
    `ip` fixes the address (for a check that needs the same address in several contexts); default: a new random one."""
    ip = ip or alamat_rawak()
    print(f"alamat klien {label}: {ip}", flush=True)
    kepala = {**opts.get("extra_http_headers", {}), "x-forwarded-for": ip}
    return b.new_context(**{**opts, "extra_http_headers": kepala}), ip


def limpah(pg: Page) -> tuple[int, int]:
    """(scrollWidth, clientWidth) of the page; the JS is the one of hadir_aliran.py."""
    sw, cw = pg.evaluate(LIMPAH_JS)
    return sw, cw


def foto(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"{nama}.png"))


def cari_butang(pg: Page, lang: str, kunci: str, aplikasi: str | None = None):
    """The submit button `kunci` of the demo start form on the current page, and its visible text."""
    teks = teks_butang(lang, kunci, aplikasi)
    return pg.locator(f"{BORANG_MULA}:has(input[name=butang][value='{kunci}'])").get_by_role("button", name=teks, exact=True), teks


def tekan_demo(pg: Page, lang: str, kunci: str, bajet_s: float = 30.0, aplikasi: str | None = None) -> tuple[str, float]:
    """Press the button `kunci` in the start form (a real POST, no fetch) and wait for `/<lang>/o/<awalanSlug>…`.

    Returns (slug, seconds from the press to the arrival). Raises when the button is missing or the home is not reached in time.
    """
    awalan = tetapan_demo()["awalanSlug"]
    butang, teks = cari_butang(pg, lang, kunci, aplikasi)
    try:
        butang.wait_for(timeout=15_000)
    except TamatMasa as e:
        raise RuntimeError(f"butang '{teks}' ({kunci}) tiada pada {pg.url}") from e
    mula = time.monotonic()
    butang.click()
    try:
        pg.wait_for_url(re.compile(rf"/{lang}/o/{re.escape(awalan)}[^/?#]+"), timeout=bajet_s * 1000)
    except TamatMasa as e:
        raise RuntimeError(f"tidak sampai ke rumah organisasi dalam {bajet_s} s; url sekarang {pg.url}") from e
    saat = round(time.monotonic() - mula, 2)
    padan = re.match(rf"/{lang}/o/({re.escape(awalan)}[^/?#]+)", urlparse(pg.url).path)
    if padan is None:
        raise RuntimeError(f"URL tanpa slug demo: {pg.url}")
    return padan.group(1), saat


def langkah(s: Semakan, nama: str, fn: Callable[[], object]) -> object | None:
    """Run one step; a broken step becomes a failed check with its message and the suite goes on."""
    try:
        return fn()
    except Exception as e:
        s.rekod(f"{nama} berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})
        return None


# ---- cleanup and the run ------------------------------------------------------------------------------------------

def bersih_demo(db: Path) -> int:
    """`pnpm demo:set-semula` from the repo root on this database; prints only its count lines. Returns its exit code."""
    env = {**os.environ, "RANGKA_DB_URL": f"file:{db}"}
    try:
        r = subprocess.run(["pnpm", "demo:set-semula"], cwd=AKAR, env=env, capture_output=True, text=True, timeout=300)
    except (OSError, subprocess.TimeoutExpired) as e:
        print(f"bersih: demo:set-semula tidak berjalan ({type(e).__name__})", flush=True)
        return 1
    if r.returncode == 0:
        for baris in r.stdout.splitlines():
            if re.search(r":\s*\d+\s*$", baris):
                print(f"bersih: {baris.strip()}", flush=True)
    else:
        print(f"bersih: demo:set-semula gagal rc={r.returncode}", flush=True)
    return r.returncode


def jalan_demo(huraian: str, url_lalai: str, env_url: str,
               semak: Callable[[Semakan, object, object, argparse.Namespace, Path | None, int], None],
               tambah: Callable[[argparse.ArgumentParser], None] | None = None) -> int:
    """Parse the arguments (`tambah` may add more), refuse without demo tables (rc 2), run
    `semak(s, browser, playwright, args, gambar_dir, run)`, clean up (also on SIGTERM), print the summary and `rc=`.
    Returns the exit code."""
    a = baca_hujah(huraian, url_lalai, env_url, tambah)
    if not ada_jadual_demo(a.db):
        print(f"rc=2 pangkalan data {a.db} tiada jadual demo_organisasi: jalankan "
              f"`RANGKA_DB_URL=file:{a.db} pnpm demo:set-semula` dahulu", flush=True)
        return RC_TIADA_JADUAL
    d = Path(a.gambar) if a.gambar else None
    if d is not None:
        d.mkdir(parents=True, exist_ok=True)
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))  # the `finally` below cleans up
    s = Semakan()
    mula = time.time()
    rc_bersih = 0
    print(f"url {a.url} · db {a.db} · bajet {a.bajet_s} s · tenan demo sedia ada {bil_tenan(a.db)}", flush=True)
    try:
        with sync_playwright() as p:
            b = p.webkit.launch()
            try:
                semak(s, b, p, a, d, int(mula))
            except Exception as e:
                s.rekod(f"suite berhenti: {type(e).__name__}", False, {"ralat": str(e)[:400]})
            finally:
                b.close()
    finally:
        rc_bersih = bersih_demo(a.db)
    if rc_bersih != 0:
        s.rekod("pembersihan pnpm demo:set-semula", False, {"rc": rc_bersih})
    print(f"masa {round(time.time() - mula)} s · {s.n} semakan · {len(s.gagal)} gagal", flush=True)
    for g in s.gagal:
        print(f"GAGAL: {g}", flush=True)
    rc = 1 if s.gagal else 0
    print(f"rc={rc}", flush=True)
    return rc

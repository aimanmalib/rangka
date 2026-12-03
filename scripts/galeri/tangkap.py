#!/usr/bin/env python3
"""Raw screens for the Devpost gallery (P14b), WebKit, device scale factor from galeri.json.

Three sources, all fictional data:
  live   — the deployed demo (Tempah + Hadir), signed in ONLY through the "Try as admin" button: one press per app
           (`tempah` or `hadir` alone = that app only; the demo is rate limited per IP), so a full run uses 2 presses;
  local  — Tempah dev server on a seeded database, signed in as the jury account (a member of every seeded organisation),
           one phone screenshot per organisation in packages/teras/benih.json (read only, nothing is written);
  video  — the last frame of the recorded Kiro session (P12c-2) from the owner's file drop, through ffmpeg.

Usage (browser queue on the host):
  python3 scripts/galeri/tangkap.py <outdir> [--sahaja live|tempah|hadir|hadir-xray,local,video]
      [--url-tempah-lokal http://localhost:3106] [--video ~/portal/uploads/rangka-sesi-app3-dipadatkan.mp4]
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

AKAR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(AKAR / "e2e"))
from demo_asas import tekan_demo  # noqa: E402
from hadir_layout import log_masuk  # noqa: E402
from playwright.sync_api import Page, sync_playwright  # noqa: E402

KONFIG = json.loads((Path(__file__).parent / "galeri.json").read_text())
DSF = KONFIG["saiz"]["dsf"]
URL_HIDUP = [u.strip() for u in (AKAR / "deploy/urls.txt").read_text().split() if u.startswith("https://")]


def asal(nama: str) -> str:
    """Origin of the live URL whose host starts with `nama` (deploy/urls.txt is the list of live URLs)."""
    for u in URL_HIDUP:
        hos = u.split("/")[2]
        if hos.startswith(nama):
            return "https://" + hos
    raise SystemExit(f"no live URL for {nama} in deploy/urls.txt")


def tunggu(pg: Page, ms: int = 1200) -> None:
    try:
        pg.wait_for_load_state("networkidle", timeout=8000)
    except Exception:
        pass
    pg.wait_for_timeout(ms)


def hari_bekerja(mula: date, n: int) -> list[str]:
    hasil, d = [], mula
    while len(hasil) < n:
        d += timedelta(days=1)
        if d.weekday() < 5:
            hasil.append(d.isoformat())
    return hasil


def tarikh_terisi(pg: Page, url: str, slug: str) -> str:
    """The coming weekday with the most bookings on the grid (the demo copy has bookings on weekdays).
    Counts booking cells only: a cell whose text is neither the free label nor the not-bookable label (the labels come from
    apps/tempah/mesej/en.json), so a day whose past slots show "Not bookable" does not win by its empty cells."""
    mesej = json.loads((AKAR / "apps/tempah/mesej/en.json").read_text())["tempah"]["slot"]
    kosong, tidak = mesej["kosong"], mesej["tidakBoleh"]
    terbaik = (-1, "")
    for t in hari_bekerja(date.today(), 5):
        pg.goto(f"{url}/en/o/{slug}?tarikh={t}", wait_until="domcontentloaded", timeout=60_000)
        tunggu(pg, 300)
        n = pg.evaluate("""([kosong, tidak]) => [...document.querySelectorAll('main [data-sel]')]
          .filter(e => e.tagName !== 'BUTTON').filter(e => { const s = e.innerText.trim(); return s && s !== kosong && s !== tidak; })
          .length""", [kosong, tidak])
        terbaik = max(terbaik, (n, t))
    return terbaik[1]


def live_tempah(b, peranti: dict, out: Path) -> None:
    desk = {"viewport": {"width": 1440, "height": 900}, "device_scale_factor": DSF}
    fon = {**peranti["iPhone 13"], "device_scale_factor": DSF}
    tempah = asal("tempah-")

    ctx = b.new_context(**desk)
    pg = ctx.new_page()
    pg.goto(f"{tempah}/en/masuk?demo=1", wait_until="domcontentloaded", timeout=60_000)
    slug, _ = tekan_demo(pg, "en", "admin", 30.0)
    t = tarikh_terisi(pg, tempah, slug)
    print("tempah", slug, t, flush=True)
    keadaan = ctx.storage_state()
    pg.goto(f"{tempah}/en/o/{slug}?tarikh={t}&xray=1", wait_until="domcontentloaded", timeout=60_000)
    tunggu(pg, 2500)
    pg.screenshot(path=str(out / "tempah-xray-1440.png"))
    ctx.close()

    ctx = b.new_context(**fon, storage_state=keadaan)
    pg = ctx.new_page()
    pg.goto(f"{tempah}/en/o/{slug}?tarikh={t}", wait_until="domcontentloaded", timeout=60_000)
    tunggu(pg)
    kunci = pg.evaluate("""() => { for (const tr of document.querySelectorAll('tbody tr'))
        for (const b of tr.querySelectorAll('td button[aria-pressed=false][data-sel]')) {
          const [s, i] = b.dataset.sel.split(':'); const n = document.querySelector(`[data-sel="${s}:${+i + 1}"]`);
          if (n && n.getAttribute('aria-pressed') === 'false') return [b.dataset.sel, n.dataset.sel]; } return null; }""")
    if kunci:
        for k in kunci:
            pg.locator(f'[data-sel="{k}"]').scroll_into_view_if_needed()
            pg.locator(f'[data-sel="{k}"]').click()
            pg.wait_for_selector("form[aria-label]")
            pg.wait_for_timeout(600)
        pg.fill("form[aria-label] input", "Parent-teacher meeting")
        pg.wait_for_timeout(800)
    pg.screenshot(path=str(out / "tempah-pilih-ip13.png"))
    for laluan, nama in (("kelulusan", "tempah-kelulusan-ip13.png"), ("tetapan", "tempah-tetapan-ip13.png")):
        pg.goto(f"{tempah}/en/o/{slug}/{laluan}", wait_until="domcontentloaded", timeout=60_000)
        tunggu(pg)
        pg.screenshot(path=str(out / nama))
    ctx.close()


def live_hadir(b, peranti: dict, out: Path) -> None:
    desk = {"viewport": {"width": 1440, "height": 900}, "device_scale_factor": DSF}
    fon = {**peranti["iPhone 13"], "device_scale_factor": DSF}
    hadir = asal("hadir-")
    ctx = b.new_context(**desk)
    pg = ctx.new_page()
    pg.goto(f"{hadir}/en/masuk?demo=1", wait_until="domcontentloaded", timeout=60_000)
    slug, _ = tekan_demo(pg, "en", "admin", 30.0)
    print("hadir", slug, flush=True)
    tunggu(pg)
    pautan = pg.locator("a[href*='/paparan']")
    if pautan.count() == 0:
        pg.locator("main a[href*='/sesi/']:not([href$='/baharu'])").first.click()
        tunggu(pg)
    href = pg.locator("a[href*='/paparan']").first.get_attribute("href")
    sesi = href.split("/sesi/")[1].split("/")[0]
    pg.goto(hadir + href, wait_until="domcontentloaded", timeout=60_000)
    tunggu(pg, 4000)
    pg.screenshot(path=str(out / "hadir-projektor-1440.png"))
    keadaan = ctx.storage_state()
    # X-ray last: the app remembers the toggle, so every screen after it would carry the labels.
    xray_hadir(pg, hadir, slug, out, "hadir-xray-1440.png")
    ctx.close()

    ctx = b.new_context(**fon, storage_state=keadaan)
    pg = ctx.new_page()
    pg.goto(f"{hadir}/en/o/{slug}/hadir/{sesi}", wait_until="domcontentloaded", timeout=60_000)
    tunggu(pg)
    pg.screenshot(path=str(out / "hadir-daftar-ip13.png"))
    pg.goto(f"{hadir}/en/o/{slug}/tetapan", wait_until="domcontentloaded", timeout=60_000)
    tunggu(pg)
    pg.screenshot(path=str(out / "hadir-tetapan-ip13.png"))
    xray_hadir(pg, hadir, slug, out, "hadir-xray-ip13.png")
    ctx.close()


def xray_hadir(pg: Page, hadir: str, slug: str, out: Path, nama: str) -> None:
    pg.goto(f"{hadir}/en/o/{slug}?xray=1", wait_until="domcontentloaded", timeout=60_000)
    tunggu(pg, 2500)
    pg.screenshot(path=str(out / nama))


def live_hadir_xray(b, peranti: dict, out: Path) -> None:
    """Only the two X-ray screens (gallery image 04), one demo press. Needs no open session, unlike live_hadir."""
    hadir = asal("hadir-")
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=DSF)
    pg = ctx.new_page()
    pg.goto(f"{hadir}/en/masuk?demo=1", wait_until="domcontentloaded", timeout=60_000)
    slug, _ = tekan_demo(pg, "en", "admin", 30.0)
    print("hadir-xray", slug, flush=True)
    tunggu(pg)
    keadaan = ctx.storage_state()
    xray_hadir(pg, hadir, slug, out, "hadir-xray-1440.png")
    ctx.close()
    ctx = b.new_context(**{**peranti["iPhone 13"], "device_scale_factor": DSF}, storage_state=keadaan)
    xray_hadir(ctx.new_page(), hadir, slug, out, "hadir-xray-ip13.png")
    ctx.close()


def local(b, peranti: dict, out: Path, url: str) -> None:
    benih = json.loads((AKAR / "packages/teras/benih.json").read_text())
    fon = {**peranti["iPhone 13"], "device_scale_factor": DSF}
    ctx = b.new_context(**fon)
    pg = ctx.new_page()
    pg.goto(f"{url}/en/masuk", wait_until="networkidle", timeout=180_000)
    log_masuk(pg, benih["juri"][0]["emel"], benih["kataLaluanDemo"])
    for org in benih["organisasi"]:
        t = tarikh_terisi(pg, url, org["slug"])
        pg.goto(f"{url}/en/o/{org['slug']}?tarikh={t}", wait_until="networkidle", timeout=180_000)
        tunggu(pg)
        pg.add_style_tag(content="nextjs-portal { display: none !important; }")  # the dev server's own badge
        pg.screenshot(path=str(out / f"penyewa-{org['slug']}-ip13.png"))
        print("penyewa", org["slug"], t, flush=True)
    ctx.close()


def video(out: Path, fail: Path) -> None:
    tempoh = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(fail)],
                                  capture_output=True, text=True, check=True).stdout)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{tempoh - 1:.2f}", "-i", str(fail), "-frames:v", "1",
                    str(out / "kiro-pinjam-akhir.png")], check=True)


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("out")
    a.add_argument("--sahaja", default="live,local,video")
    a.add_argument("--url-tempah-lokal", default="http://localhost:3106")
    a.add_argument("--video", default=str(Path.home() / "portal/uploads/rangka-sesi-app3-dipadatkan.mp4"))
    h = a.parse_args()
    out = Path(h.out)
    out.mkdir(parents=True, exist_ok=True)
    pilih = set(h.sahaja.split(","))
    if "video" in pilih:
        video(out, Path(h.video))
    if pilih & {"live", "tempah", "hadir", "hadir-xray", "local"}:
        with sync_playwright() as p:
            b = p.webkit.launch()
            if pilih & {"live", "tempah"}:
                live_tempah(b, p.devices, out)
            if pilih & {"live", "hadir"}:
                live_hadir(b, p.devices, out)
            elif "hadir-xray" in pilih:
                live_hadir_xray(b, p.devices, out)
            if "local" in pilih:
                local(b, p.devices, out, h.url_tempah_lokal)
            b.close()
    print("ok", sorted(x.name for x in out.glob("*.png")))


if __name__ == "__main__":
    main()

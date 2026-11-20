#!/usr/bin/env python3
"""My attendance, `/o/<slug>/saya` (task 26, R10 R14) — WebKit.

Faces: iPhone 13 (ms), 320x640 (en), 1440x900 (ms). Per face, each check is printed as LULUS/GAGAL with measurements:
  setup: staf opens TWO `e2e-` sesi through the form (the default expected list: the members with the pengguna role).
      In the database, sesi A gets a manual `lewat` kehadiran for the pengguna (marker = the staf) and a kehadiran for
      ANOTHER expected member; sesi B is closed with no row for the pengguna;
  (a) the pengguna's row of sesi A reads "Lewat"/"Late", shows the manual flag, and its time is the database `pada` in the
      organisation zone (the `<time datetime>` is that instant, the shown hour and minute are the local ones);
  (b) the row of sesi B reads "Tidak hadir"/"Not present" and shows no time and no manual flag;
  (c) the page HTML holds no name of another member listed in benih.json and no link to a `/sesi/` page;
  (d) the summary: each `[data-jumlah=k] [data-kata]` reads the message word and each `[data-angka]` the number computed from
      the database for this pengguna in this organisation; the rows are exactly the database rows of that person
      (kehadiran + closed expected sesi without a row, capped by config). Also checked (h): the three blocks stand in one
      row, the numbers use the heading font at >= 1.5x the size of the word, no block overflows, the list has its name;
  (e) as the staf: the page lists only the staf's own rows (none of the two e2e sesi: the staf is not expected), and the
      title of each row links to its attendance page;
  (f) layout: scrollWidth <= clientWidth at every face (also after scrolling to the end), touch targets >= 44 px, and at
      1440 the main content is <= 960 px wide (measured for the pengguna page and the staf page by the shared
      `semak_susun` of hadir_kehadiran.py, which prints these checks as "(h)"). Also (h), at every width: each check-in
      `<time>` renders on one line (the pengguna page has the Lewat manual row of sesi A, so the measured count is > 0).
Screenshots of (a)/(b) go to --gambar. Waits are by conditions, never fixed sleeps. Every sesi this script creates (title
prefix `e2e-`) is deleted at the end and on SIGTERM, with its jangkaan, kod, kehadiran, cubaan and audit rows.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_saya.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB; screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR. Accounts, names and
password come from packages/teras/benih.json (first organisation); texts from apps/hadir/mesej/<lang>.json; the row cap
from apps/hadir/konfig.json.
"""

from __future__ import annotations

import re
import sys
import time
import uuid
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import Page

from hadir_asas import buka_sesi, jalan_suite, muka_biasa, sambung
from hadir_kehadiran import id_dan_nama, semak_susun
from hadir_layout import AKAR, Semakan, baca_json
from hadir_sesi import AWALAN, bersihkan, emel, masuk

TAMAT = 60_000
JAM_JS = "() => !!document.querySelector('main [data-baris]') || !!document.querySelector('main h1')"


def zon_org(db: Path, slug: str) -> str:
    with sambung(db) as c:
        r = c.execute("SELECT json_extract(t.data, '$.zonMasa') FROM tetapan t JOIN organisasi o "
                      "ON o.id = t.organisasi_id WHERE o.slug = ?", (slug,)).fetchone()
    return r[0] if r and r[0] else baca_json(AKAR / "packages/teras/tetapan.lalai.json")["zonMasa"]


def id_org(db: Path, slug: str) -> str:
    with sambung(db) as c:
        return c.execute("SELECT id FROM organisasi WHERE slug = ?", (slug,)).fetchone()[0]


def ada_jangkaan(db: Path, sid: str, pengguna_id: str) -> bool:
    with sambung(db) as c:
        return c.execute("SELECT count(*) FROM jangkaan WHERE sesi_id = ? AND pengguna_id = ?",
                         (sid, pengguna_id)).fetchone()[0] == 1


def sisip_kehadiran(db: Path, sid: str, pengguna_id: str, status: str, pada: int, oleh: str | None,
                    dijangka: int = 1) -> None:
    """A kehadiran row as the services would write it: `manual` follows the marker; `dijangka` is 0 for an extra."""
    with sambung(db) as c:
        org = c.execute("SELECT organisasi_id FROM sesi_hadir WHERE id = ?", (sid,)).fetchone()[0]
        c.execute("INSERT INTO kehadiran (id, organisasi_id, sesi_id, pengguna_id, status, pada, dijangka, manual, ditanda_oleh) "
                  "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                  (f"e2e-{uuid.uuid4()}", org, sid, pengguna_id, status, pada, dijangka, 0 if oleh is None else 1, oleh))
        c.commit()


def tutup_db(db: Path, sid: str) -> None:
    """Close a sesi as the close service does: status, `tamat` (never before `mula`), and the stored codes erased."""
    with sambung(db) as c:
        c.execute("UPDATE sesi_hadir SET status = 'ditutup', tamat = MAX(?, mula) WHERE id = ?",
                  (int(time.time() * 1000), sid))
        c.execute("DELETE FROM kod_tetingkap WHERE sesi_id = ?", (sid,))
        c.commit()


def pada_db(db: Path, sid: str, pengguna_id: str) -> int:
    with sambung(db) as c:
        return c.execute("SELECT pada FROM kehadiran WHERE sesi_id = ? AND pengguna_id = ?", (sid, pengguna_id)).fetchone()[0]


def baris_db(db: Path, org_id: str, pengguna_id: str) -> tuple[set[str], dict[str, int]]:
    """The ids of the rows the page must list for this person, and the totals, from SQL written independently of the service."""
    sekarang = int(time.time() * 1000)
    with sambung(db) as c:
        ada = c.execute("SELECT sesi_id, status FROM kehadiran WHERE organisasi_id = ? AND pengguna_id = ?",
                        (org_id, pengguna_id)).fetchall()
        tiada = [r[0] for r in c.execute(
            "SELECT j.sesi_id FROM jangkaan j JOIN sesi_hadir s ON s.id = j.sesi_id AND s.organisasi_id = j.organisasi_id "
            "WHERE j.organisasi_id = ? AND j.pengguna_id = ? "
            "AND (s.status = 'ditutup' OR s.mula + s.panjang_minit * 60000 <= ?) "
            "AND NOT EXISTS (SELECT 1 FROM kehadiran k WHERE k.sesi_id = j.sesi_id AND k.pengguna_id = j.pengguna_id)",
            (org_id, pengguna_id, sekarang))]
    jumlah = {"hadir": sum(1 for r in ada if r[1] == "hadir"), "lewat": sum(1 for r in ada if r[1] == "lewat"),
              "tidakHadir": len(tiada)}
    return {r[0] for r in ada} | set(tiada), jumlah


def jam_cocok(teks: str, pada_ms: int, zon: str) -> bool:
    """The text holds the local hour (24 h or 12 h clock) and minute of the instant in the organisation zone."""
    t = datetime.fromtimestamp(pada_ms / 1000, ZoneInfo(zon))
    h12 = t.hour % 12 or 12
    return any(int(m) == t.minute and int(h) in (t.hour, h12) for h, m in re.findall(r"(\d{1,2}):(\d{2})", teks))


def id_halaman(pg: Page) -> list[str]:
    return pg.eval_on_selector_all("main [data-baris]", "els => els.map(e => e.getAttribute('data-baris'))")


MASA_JS = """() => [...document.querySelectorAll('main [data-lajur="masa"] time')].map(e => {
  const r = document.createRange();
  r.selectNodeContents(e);
  const baris = e.closest('[data-baris]');
  return {id: baris ? baris.getAttribute('data-baris') : null, teks: e.textContent,
          rect_elemen: e.getClientRects().length, rect_julat: r.getClientRects().length};
})"""

RINGKASAN_JS = """() => {
  const probe = document.createElement('span');
  probe.style.fontFamily = 'var(--fon-tajuk)';
  document.body.appendChild(probe);
  const fonTajuk = getComputedStyle(probe).fontFamily;
  probe.remove();
  const blok = [...document.querySelectorAll('[data-ringkasan] [data-jumlah]')].map(b => {
    const a = b.querySelector('[data-angka]'), k = b.querySelector('[data-kata]');
    const ca = getComputedStyle(a), ck = getComputedStyle(k);
    return {k: b.getAttribute('data-jumlah'), top: b.getBoundingClientRect().top, fon: ca.fontFamily,
            fa: parseFloat(ca.fontSize), fk: parseFloat(ck.fontSize), tabular: ca.fontVariantNumeric,
            berat: parseInt(ca.fontWeight, 10), sw: b.scrollWidth, cw: b.clientWidth};
  });
  return {fonTajuk, blok};
}"""


def semak_masa_sebaris(s: Semakan, pg: Page, lebar: int, label: str, apa: str, wajib_ada: bool = True) -> None:
    """(h) Every check-in `<time>` renders on ONE line (one client rect for the element and for its text range), at every
    width. On the pengguna page there must be at least one measured element, so the check cannot pass empty."""
    ukur = pg.evaluate(MASA_JS)
    gagal = [{"id": u["id"], "teks": u["teks"], "rect_elemen": u["rect_elemen"], "rect_julat": u["rect_julat"]}
             for u in ukur if u["rect_elemen"] != 1 or u["rect_julat"] != 1]
    s.rekod(f"(h) {label} {apa}: masa daftar masuk (<time>) sebaris, tidak terbelah ({lebar} px)",
            (len(ukur) > 0 or not wajib_ada) and not gagal,
            {"diukur": len(ukur), "gagal": gagal})


def semak_ringkasan(s: Semakan, pg: Page, label: str, nama_akses: str) -> None:
    """(h) The summary: three blocks in one row, heading-font numbers at least 1.5x the word, no block overflows, and the
    list has its accessible name."""
    r = pg.evaluate(RINGKASAN_JS)
    blok = r["blok"]
    nama = pg.locator("[data-ringkasan]").get_attribute("aria-label")
    satu_baris = len(blok) == 3 and max(b["top"] for b in blok) - min(b["top"] for b in blok) <= 1
    besar = len(blok) == 3 and all(b["fa"] >= 1.5 * b["fk"] and b["fon"] == r["fonTajuk"] and b["berat"] >= 700
                                   and "tabular-nums" in b["tabular"] for b in blok)
    muat_blok = len(blok) == 3 and all(b["sw"] <= b["cw"] for b in blok)
    s.rekod(f"(h) {label} ringkasan: tiga blok sebaris, nombor fon tajuk >= 1.5x perkataan (tabular), tiada blok melimpah, nama akses",
            satu_baris and besar and muat_blok and nama == nama_akses,
            {"blok": blok, "fon_tajuk": r["fonTajuk"], "nama": nama, "satu_baris": satu_baris, "besar": besar,
             "muat": muat_blok})


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-saya-{nama}.png"))


def muat(pg: Page, url: str) -> None:
    pg.goto(url, wait_until="networkidle", timeout=120_000)
    pg.wait_for_selector("main h1", timeout=TAMAT)
    pg.wait_for_function(JAM_JS, timeout=TAMAT)


def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    url, slug, db = a.url, benih["organisasi"][0]["slug"], Path(a.db)
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    h, st = m["hadir"], m["status"]["hadir"]
    kata = benih["kataLaluanDemo"]
    had = baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["senarai"]["hadSaya"]
    lebar = opts.get("viewport", {}).get("width", 0)
    ahli = benih["organisasi"][0]["ahli"]
    org_id, zon = id_org(db, slug), zon_org(db, slug)
    staf_id, _ = id_dan_nama(db, emel(benih, "staf"))
    p_id, p_nama = id_dan_nama(db, emel(benih, "pengguna"))
    lain_id, _ = id_dan_nama(db, next(x["emel"] for x in ahli if x["nama"] == "Pengguna Cempaka 2"))
    nama_lain = [x["nama"] for x in ahli if x["nama"] != p_nama]

    ctx, pg = masuk(b, opts, url, lang, slug, emel(benih, "staf"), kata)
    sid_a = buka_sesi(s, pg, lang, slug, url, m, f"{AWALAN}{run}-{label}-saya-a", label, tanda="s1")
    sid_b = buka_sesi(s, pg, lang, slug, url, m, f"{AWALAN}{run}-{label}-saya-b", label, tanda="s2")
    if sid_a is None or sid_b is None:
        ctx.close()
        return
    syarat = (ada_jangkaan(db, sid_a, p_id) and ada_jangkaan(db, sid_a, lain_id) and ada_jangkaan(db, sid_b, p_id)
              and not ada_jangkaan(db, sid_a, staf_id) and not ada_jangkaan(db, sid_b, staf_id))
    s.rekod(f"(setup) {label} jangkaan: pengguna dan ahli lain dijangka, staf tidak", syarat, {"sid_a": sid_a, "sid_b": sid_b})
    sekarang = int(time.time() * 1000)
    sisip_kehadiran(db, sid_a, p_id, "lewat", sekarang, staf_id)
    sisip_kehadiran(db, sid_a, lain_id, "hadir", sekarang, None)
    tutup_db(db, sid_b)

    ctx_p, pp = masuk(b, opts, url, lang, slug, emel(benih, "pengguna"), kata)
    halaman = f"{url}/{lang}/o/{slug}/saya"
    muat(pp, halaman)
    baris_a = pp.locator(f'[data-baris="{sid_a}"]')
    baris_b = pp.locator(f'[data-baris="{sid_b}"]')
    baris_a.wait_for(timeout=TAMAT)
    baris_b.wait_for(timeout=TAMAT)

    # (a) sesi A: "Lewat", the manual flag, and the check-in time in the organisation zone.
    pada = pada_db(db, sid_a, p_id)
    teks_masa = baris_a.locator('[data-lajur="masa"]').inner_text()
    iso = baris_a.locator("time").get_attribute("datetime") or ""
    iso_ms = int(datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp() * 1000) if iso else -1
    bendera = baris_a.locator('[data-lajur="manual"]')
    s.rekod(f"(a) {label} baris sesi A: '{st['lewat']}', bendera manual tanpa nama, masa = pada pangkalan data dalam zon organisasi",
            baris_a.locator('[data-lajur="status"]').inner_text().strip() == st["lewat"]
            and bendera.count() == 1 and bendera.inner_text().strip() == h["saya"]["manual"]
            and iso_ms == pada and jam_cocok(teks_masa, pada, zon),
            {"status": baris_a.locator('[data-lajur="status"]').inner_text().strip(), "bendera": bendera.count(),
             "masa": teks_masa, "iso_ms": iso_ms, "pada_db": pada, "zon": zon})

    # (b) sesi B: "Tidak hadir", no time, no manual flag.
    s.rekod(f"(b) {label} baris sesi B (ditutup, dijangka, tiada rekod): '{h['kehadiran']['tidakHadir']}', tiada masa, tiada bendera",
            baris_b.locator('[data-lajur="status"]').inner_text().strip() == h["kehadiran"]["tidakHadir"]
            and baris_b.get_attribute("data-status") == "tidakHadir" and baris_b.locator("time").count() == 0
            and baris_b.locator('[data-lajur="manual"]').count() == 0,
            {"status": baris_b.locator('[data-lajur="status"]').inner_text().strip(),
             "time": baris_b.locator("time").count(), "bendera": baris_b.locator('[data-lajur="manual"]').count()})
    gambar(pp, d, f"{label}-lewat-tidak-hadir")

    # (c) no name of another member, no link to a /sesi/ page.
    html = ctx_p.request.get(halaman).text() + pp.content()
    bocor = [n for n in nama_lain if n in html]
    pautan = pp.locator('main a[href*="/sesi/"]').count()
    s.rekod(f"(c) {label} HTML tanpa nama ahli lain dan tanpa pautan /sesi/",
            not bocor and pautan == 0 and re.search(r'href="[^"]*/sesi/', html) is None,
            {"nama_bocor": bocor, "pautan_sesi": pautan})

    # (d) the summary and the rows equal the database for this person.
    ids_db, jumlah_db = baris_db(db, org_id, p_id)
    jumlah_halaman = {k: int(pp.locator(f'[data-jumlah="{k}"]').get_attribute("data-n")) for k in jumlah_db}
    teks_ok = all(pp.locator(f'[data-jumlah="{k}"] [data-kata]').inner_text().strip() == h["saya"]["jumlah"][k]
                  and pp.locator(f'[data-jumlah="{k}"] [data-angka]').inner_text().strip() == str(v)
                  for k, v in jumlah_db.items())
    ids_halaman = id_halaman(pp)
    sama = set(ids_halaman) == ids_db if len(ids_db) <= had else (set(ids_halaman) <= ids_db and len(ids_halaman) == had)
    s.rekod(f"(d) {label} ringkasan dan baris = pangkalan data (hadir/lewat/tidak hadir), baris = baris pangkalan data orang ini",
            jumlah_halaman == jumlah_db and teks_ok and sama and len(ids_halaman) == len(set(ids_halaman)),
            {"halaman": jumlah_halaman, "db": jumlah_db, "baris_halaman": len(ids_halaman), "baris_db": len(ids_db)})
    semak_ringkasan(s, pp, label, h["saya"]["labelRingkasan"])
    semak_susun(s, pp, lebar, label, "kehadiran saya (pengguna)")
    semak_masa_sebaris(s, pp, lebar, label, "kehadiran saya (pengguna)")
    ctx_p.close()

    # (e) the staf sees only the staf's own rows; the title links to the attendance page.
    muat(pg, halaman)
    ids_staf = id_halaman(pg)
    ids_db_staf, _ = baris_db(db, org_id, staf_id)
    sama_staf = set(ids_staf) == ids_db_staf if len(ids_db_staf) <= had else set(ids_staf) <= ids_db_staf
    pautan_staf = pg.locator('main [data-baris] a[href*="/sesi/"]').count()
    s.rekod(f"(e) {label} staf: hanya baris sendiri (bukan dua sesi e2e), tajuk berpaut ke halaman kehadiran sesi",
            sid_a not in ids_staf and sid_b not in ids_staf and sama_staf and pautan_staf == len(ids_staf),
            {"baris": len(ids_staf), "baris_db": len(ids_db_staf), "pautan": pautan_staf})
    semak_susun(s, pg, lebar, label, "kehadiran saya (staf)")
    semak_masa_sebaris(s, pg, lebar, label, "kehadiran saya (staf)", wajib_ada=False)
    ctx.close()


def main() -> int:
    return jalan_suite(__doc__, bersihkan, muka_biasa, semak_muka)


if __name__ == "__main__":
    sys.exit(main())

"""CSV export of the Tempah report (task 22, R13, P14) — WebKit, called from `tempah_laporan.jalan`.

Uses the test week of the report flow (far in the future; its two e2e bookings) plus one extra REJECTED booking whose
title starts with `=` (a formula), written here and deleted here. Checks, per face:
- staf: the download URL answers 403 and the body holds none of the e2e titles;
- pentadbir: the download control is on the page; clicking it downloads a file that starts with a UTF-8 BOM, whose header
  row equals the translated column names, holding exactly the three e2e rows (every status, labels in the locale, sumber
  name in the locale, local start/end of the approved one = opening time + 60 min), the formula title neutralised as
  `'` + title, and one `laporan.eksport` audit row per download.
Audit rows written by the export of the test week are removed at the end.
"""

from __future__ import annotations

import csv
import datetime as dt
import io
import sqlite3
import uuid
from pathlib import Path
from zoneinfo import ZoneInfo


def sisip_formula(db: Path, org: str, sumber: str, emel_staf: str, zon: str, hari: dt.date, buka_jam: str,
                  awalan: str) -> str:
    """A rejected booking on the test day, 4 h after opening, whose title begins with `=`; returns the title."""
    jam, minit = (int(x) for x in buka_jam.split(":"))
    a = dt.datetime.combine(hari, dt.time(), tzinfo=ZoneInfo(zon)) + dt.timedelta(minutes=jam * 60 + minit + 240)
    b = a + dt.timedelta(minutes=30)
    tajuk = f"=HYPERLINK(\"x\",\"{awalan}-csv\")"
    with sqlite3.connect(db, timeout=30) as c:
        pengguna = c.execute("SELECT id FROM pengguna WHERE email = ?", (emel_staf,)).fetchone()[0]
        kini = int(dt.datetime.now(dt.timezone.utc).timestamp() * 1000)
        c.execute("INSERT INTO tempahan (id, organisasi_id, sumber_id, pengguna_id, mula, tamat, tajuk, status, "
                  "dicipta_pada, dikemas_kini_pada) VALUES (?, ?, ?, ?, ?, ?, ?, 'ditolak', ?, ?)",
                  (str(uuid.uuid4()), org, sumber, pengguna, int(a.timestamp() * 1000), int(b.timestamp() * 1000),
                   tajuk, kini, kini))
    return tajuk


def bersihkan(db: Path, org: str, tajuk: str, dari: str, mula_ms: int) -> None:
    with sqlite3.connect(db, timeout=30) as c:
        c.execute("DELETE FROM tempahan WHERE organisasi_id = ? AND tajuk = ?", (org, tajuk))
        c.execute("DELETE FROM audit WHERE organisasi_id = ? AND tindakan = 'laporan.eksport' AND pada >= ? "
                  "AND sasaran LIKE ?", (org, mula_ms, f"%{dari}%"))


def bil_audit(db: Path, org: str, dari: str) -> int:
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as c:
        return c.execute("SELECT count(*) FROM audit WHERE organisasi_id = ? AND tindakan = 'laporan.eksport' "
                         "AND sasaran LIKE ?", (org, f"%{dari}%")).fetchone()[0]


def url_csv(url: str, lang: str, slug: str, tarikh: str) -> str:
    return f"{url}/{lang}/o/{slug}/laporan/csv?tempoh=minggu&tarikh={tarikh}"


def semak_staf(s, ctx, label: str, csv_url: str, tajuk: list[str]) -> None:
    r = ctx.request.get(csv_url, max_redirects=0)
    badan = r.text()
    s.rekod(f"(c) {label} staf: CSV 403 tanpa data", r.status == 403 and not any(t in badan for t in tajuk),
            {"status": r.status, "badan": badan[:120]})


def semak_pentadbir(s, pg, label: str, m: dict, d: dict) -> None:
    """`d`: db, org, dari (week start), tajuk {status: title}, nama (sumber in this locale), mula, tamat (approved, HH:MM)."""
    pautan = pg.locator("main a[download]")
    s.rekod(f"(c) {label} butang muat turun CSV ada", pautan.count() == 1, {"bil": pautan.count()})
    if pautan.count() != 1:
        return
    pautan.scroll_into_view_if_needed()
    d["gambar"](pg, f"{label}-csv")
    sebelum = bil_audit(d["db"], d["org"], d["dari"])
    with pg.expect_download(timeout=60_000) as muat:
        pautan.click()
    fail = muat.value
    data = Path(fail.path()).read_bytes()
    teks = data.decode("utf-8-sig")
    baris = list(csv.reader(io.StringIO(teks, newline="")))
    k = m["tempah"]["laporan"]["csv"]["lajur"]
    kepala = [k["tarikh"], k["mula"], k["tamat"], k["sumber"], k["tajuk"], k["status"], k["penempah"]]
    s.rekod(f"(c) {label} fail .csv bermula BOM UTF-8, baris CRLF",
            data.startswith(b"\xef\xbb\xbf") and b"\r\n" in data and fail.suggested_filename.endswith(".csv"),
            {"nama": fail.suggested_filename, "awal": data[:12].hex()})
    s.rekod(f"(c) {label} kepala lajur ikut bahasa", baris[:1] == [kepala], {"dapat": baris[:1], "jangka": kepala})
    e2e = {r[4]: r for r in baris[1:] if len(r) == 7 and d["awalan"] in r[4]}
    st = m["status"]
    lulus = e2e.get(d["tajuk"]["diluluskan"])
    s.rekod(f"(c) {label} tiga baris e2e, status + sumber ikut bahasa",
            len(e2e) == 3
            and {r[5] for r in e2e.values()} == {st["diluluskan"], st["menunggu"], st["ditolak"]}
            and all(r[3] == d["nama"] for r in e2e.values()),
            {"baris": list(e2e.values())})
    s.rekod(f"(c) {label} masa tempatan baris diluluskan",
            lulus is not None and lulus[0] == d["hari"] and lulus[1] == d["mula"] and lulus[2] == d["tamat"],
            {"baris": lulus, "jangka": [d["hari"], d["mula"], d["tamat"]]})
    s.rekod(f"(c) {label} tajuk formula dineutralkan", ("'" + d["tajuk"]["formula"]) in e2e,
            {"tajuk": list(e2e)})
    selepas = bil_audit(d["db"], d["org"], d["dari"])
    s.rekod(f"(c) {label} satu audit laporan.eksport", selepas == sebelum + 1, {"sebelum": sebelum, "selepas": selepas})


__all__ = ["sisip_formula", "bersihkan", "url_csv", "semak_staf", "semak_pentadbir"]

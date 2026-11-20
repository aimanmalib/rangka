"""Data side of the CSV export check (hadir_csv.py): the rows the check adds, the database oracles of the file rows,
parsing, and the cleanup. SQL and arithmetic are written here, not taken from the app. The report oracle (`rajah_sesi`,
`rajah_orang`, `julat_minggu`) is the shared one of hadir_asas.py.
"""

from __future__ import annotations

import csv
import io
import json
import re
import time
import uuid
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from hadir_asas import mengandungi_kod, rajah_sesi, sambung
from hadir_layout import AKAR, baca_json
from hadir_saya import sisip_kehadiran

AWALAN_FORMULA = '=HYPERLINK("x","e2e-csv-'  # a title that is a spreadsheet formula; the marker finds it again
EKSPORT = "laporan.hadir.eksport"
MULA_MS: list[int] = []  # start of the first face's CSV check; the SIGTERM cleanup reads it


def mula_larian() -> int:
    if not MULA_MS:
        MULA_MS.append(int(time.time() * 1000))
    return MULA_MS[0]


# ---- rows added by the check ---------------------------------------------------------------------------------------

def tambah(db: Path, org_id: str, sid_a: str, staf_id: str, run: int, label: str) -> dict:
    """One MANUAL kehadiran (by the staf) for a second expected person of the closed sesi A; one closed sesi whose title is a
    formula, with that person expected and no kehadiran; one closed sesi with nobody expected. Both are copies of A's row
    (same week, type, snapshot) so no column is guessed."""
    t = {"sid_a": sid_a, "org": org_id, "fid": f"e2e-csv-{uuid.uuid4()}", "kid": f"e2e-csv-{uuid.uuid4()}",
         "ftajuk": f'{AWALAN_FORMULA}{run}-{label}")', "ktajuk": f"e2e-{run}-{label}-csv-kosong",
         "mula": int(time.time() * 1000)}
    with sambung(db) as c:
        baris = c.execute("SELECT j.pengguna_id FROM jangkaan j WHERE j.sesi_id = ? AND NOT EXISTS (SELECT 1 FROM kehadiran k "
                          "WHERE k.sesi_id = j.sesi_id AND k.pengguna_id = j.pengguna_id) ORDER BY j.pengguna_id LIMIT 1",
                          (sid_a,)).fetchone()
        if baris is None:
            raise RuntimeError("sesi A tiada orang dijangka kedua tanpa rekod untuk ditanda manual")
        t["orang"] = baris[0]
        for sid, tajuk in ((t["fid"], t["ftajuk"]), (t["kid"], t["ktajuk"])):
            c.execute("INSERT INTO sesi_hadir (id, organisasi_id, tajuk, jenis, pembuka_id, mula, panjang_minit, status, tamat, "
                      "panjang_kod, saat_putaran, grace, had_salah, saat_kunci, lewat_minit) SELECT ?, organisasi_id, ?, jenis, "
                      "pembuka_id, mula, panjang_minit, 'ditutup', mula + 60000, panjang_kod, saat_putaran, grace, had_salah, "
                      "saat_kunci, lewat_minit FROM sesi_hadir WHERE id = ?", (sid, tajuk, sid_a))
        c.execute("INSERT INTO jangkaan (sesi_id, pengguna_id, organisasi_id) VALUES (?, ?, ?)", (t["fid"], t["orang"], org_id))
        c.commit()
    sisip_kehadiran(db, sid_a, t["orang"], "hadir", int(time.time() * 1000), staf_id)  # manual = 1, ditanda_oleh = staf
    return t


def padam_eksport(c, sejak: int) -> None:
    c.execute("DELETE FROM audit WHERE tindakan = ? AND sasaran LIKE 'laporan:%' AND pada >= ?", (EKSPORT, sejak))


def buang(db: Path, t: dict) -> None:
    """Delete what `tambah` added (a manual kehadiran may be deleted; the trigger only protects the others) and the export
    audit rows written since the face began."""
    with sambung(db) as c:
        c.execute("DELETE FROM kehadiran WHERE sesi_id = ? AND pengguna_id = ? AND manual = 1", (t["sid_a"], t["orang"]))
        for sid in (t["fid"], t["kid"]):
            c.execute("DELETE FROM jangkaan WHERE sesi_id = ?", (sid,))
            c.execute("DELETE FROM sesi_hadir WHERE id = ?", (sid,))
            c.execute("DELETE FROM audit WHERE sasaran = ?", (f"sesi:{sid}",))
        padam_eksport(c, t["mula"])
        c.commit()


def bersih_tambahan(db: Path) -> int:
    """For the shared cleanup (start, end, SIGTERM): formula-titled sesi left by this check, and the export audit rows since
    the check began. The manual kehadiran sits in an `e2e-` sesi, which the shared `bersihkan` removes with its rows."""
    if not db.exists():
        return 0
    with sambung(db) as c:
        ids = [r[0] for r in c.execute("SELECT id FROM sesi_hadir WHERE tajuk LIKE ?", (AWALAN_FORMULA + "%",))]
        for sid in ids:
            c.execute("DELETE FROM jangkaan WHERE sesi_id = ?", (sid,))
            c.execute("DELETE FROM sesi_hadir WHERE id = ?", (sid,))
            c.execute("DELETE FROM audit WHERE sasaran = ?", (f"sesi:{sid}",))
        if MULA_MS:
            padam_eksport(c, MULA_MS[0])
        c.commit()
    return len(ids)


# ---- reading the database ----------------------------------------------------------------------------------------------

def info_sesi(db: Path, sid: str) -> dict:
    with sambung(db) as c:
        r = c.execute("SELECT tajuk, jenis, mula, tamat FROM sesi_hadir WHERE id = ?", (sid,)).fetchone()
    return {"tajuk": r[0], "jenis": r[1], "mula": r[2], "tamat": r[3]}


def nama_pengguna(db: Path, pid: str) -> str:
    with sambung(db) as c:
        return c.execute("SELECT name FROM pengguna WHERE id = ?", (pid,)).fetchone()[0]


def label_jenis(db: Path, org_id: str, kunci: str, lang: str) -> str:
    """The label of a sesi type: the organisation's stored list when it has one, else the defaults of konfig.json."""
    with sambung(db) as c:
        r = c.execute("SELECT data FROM tetapan_hadir WHERE organisasi_id = ?", (org_id,)).fetchone()
    senarai = (json.loads(r[0]).get("jenisSesi") if r else None) \
        or baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["hadir"]["jenisSesi"]
    return next((x["label"][lang] for x in senarai if x["kunci"] == kunci), kunci)


def kod_e2e(db: Path) -> set[str]:
    with sambung(db) as c:
        return {r[0] for r in c.execute("SELECT kod FROM kod_tetingkap WHERE sesi_id IN "
                                        "(SELECT id FROM sesi_hadir WHERE tajuk LIKE 'e2e-%')")}


def audit_eksport(db: Path, org_id: str, sejak: int = 0) -> list[tuple[str, str | None]]:
    with sambung(db) as c:
        return c.execute("SELECT sasaran, butiran FROM audit WHERE organisasi_id = ? AND tindakan = ? AND pada >= ? "
                         "ORDER BY id", (org_id, EKSPORT, sejak)).fetchall()


def audit_sasaran(db: Path, org_id: str, sasaran: str) -> list[dict]:
    """The `butiran` of every export audit row with this exact `sasaran`, oldest first."""
    return [json.loads(b) if b else {} for s, b in audit_eksport(db, org_id) if s == sasaran]


# ---- the expected file rows ------------------------------------------------------------------------------------------

def tempatan(ms: int, zon: str) -> tuple[str, str]:
    """Local date and `HH:mm` of an instant in the organisation zone."""
    t = datetime.fromtimestamp(ms / 1000, ZoneInfo(zon))
    return t.strftime("%Y-%m-%d"), t.strftime("%H:%M")


def jaga(tajuk: str) -> str:
    """A cell as the guard writes it: a leading `'` when it starts with = + - @."""
    return "'" + tajuk if tajuk[:1] in ("=", "+", "-", "@") else tajuk


def baris_sesi(db: Path, org_id: str, sid: str, zon: str, lang: str, teks: dict, sekarang: int) -> list[str]:
    i, o = info_sesi(db, sid), rajah_sesi(db, sid, sekarang)
    tarikh, jam = tempatan(i["mula"], zon)
    tamat = tempatan(i["tamat"], zon)[1] if o["muktamad"] and i["tamat"] is not None else ""
    pct = "" if not o["muktamad"] or o["peratus"] is None else str(o["peratus"])
    return [tarikh, jam, tamat, jaga(i["tajuk"]), label_jenis(db, org_id, i["jenis"], lang),
            teks["muktamad"] if o["muktamad"] else teks["belum"],
            str(o["y"]), str(o["hadir"]), str(o["lewat"]), str(o["tidakHadir"]), str(o["tambahan"]), pct]


def baris_kehadiran(db: Path, org_id: str, sid: str, zon: str, lang: str, teks: dict, sekarang: int) -> list[list[str]]:
    """One row per kehadiran, plus one absent row per expected person without one when the sesi is final."""
    i, final = info_sesi(db, sid), rajah_sesi(db, sid, sekarang)["muktamad"]
    tarikh, jam = tempatan(i["mula"], zon)
    asas = [tarikh, jam, jaga(i["tajuk"]), label_jenis(db, org_id, i["jenis"], lang)]
    akhir = teks["muktamad"] if final else teks["belum"]
    with sambung(db) as c:
        ada = c.execute("SELECT pengguna_id, status, pada, dijangka, manual FROM kehadiran WHERE sesi_id = ?", (sid,)).fetchall()
        jangka = [r[0] for r in c.execute("SELECT pengguna_id FROM jangkaan WHERE sesi_id = ?", (sid,))]
    hasil = []
    for pid, status, pada, dijangka, manual in ada:
        hari, jam_pada = tempatan(pada, zon)
        hasil.append([*asas, nama_pengguna(db, pid), teks["status"][status], jam_pada if hari == tarikh else f"{hari} {jam_pada}",
                      teks["dijangka"] if dijangka else teks["tambahan"], teks["ya"] if manual else "", akhir])
    if final:
        sudah = {r[0] for r in ada}
        hasil += [[*asas, nama_pengguna(db, p), teks["status"]["tidakHadir"], "", teks["dijangka"], "", akhir]
                  for p in jangka if p not in sudah]
    return hasil


# ---- reading a file ------------------------------------------------------------------------------------------------------

def baca_csv(data: bytes) -> list[list[str]]:
    return list(csv.reader(io.StringIO(data.decode("utf-8-sig"), newline="")))


def kod_dalam(teks: str, kod: str) -> bool:
    """The kod as its own run of characters. Dates, times and decimals are blanked first: a 4-digit kod equals a year."""
    bersih = re.sub(r"\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}|\d+\.\d+", " ", teks)
    return mengandungi_kod(bersih, kod)

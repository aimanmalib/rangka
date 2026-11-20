#!/usr/bin/env python3
"""End-to-end flow of Hadir with two real people (task 29, R6 R7 R8 R9 R14) — WebKit.

Unlike hadir_daftar.py, the kod the pengguna types is READ FROM THE STAFF'S PROJECTOR (`[data-kod]` in the staf's browser
context); every step goes through the UI of separate browser contexts (staf, pengguna, a second pengguna). The database only
verifies (row counts, audit) and cleans up. Faces: iPhone 13 (ms) and 320x640 (en), both people on the same face. Per face,
each check is printed as LULUS/GAGAL with measurements:
  (a) staf signs in, opens a sesi through the form and lands on the projector; once its state is current it shows a kod of
      `panjang_kod` digits (polled in the DOM, max 30 s) and the count reads "0 of y", y = the expected people of the sesi;
  (b) pengguna signs in and reaches the check-in page by the link on the sesi list; its URL is the address printed on the
      projector (`[data-alamat]`, the locale segment apart), with no query, no fragment and no kod;
  (c) a wrong kod (right length, not the projector's, not any stored kod): the translated refusal in the result region, no
      kehadiran row for that person;
  (d) the right kod, read from the projector right before typing it: success text, status and local time, exactly one row.
      A rollover is covered by the grace rule; if the answer is still "wrong" the kod is read once more and that is recorded;
  (e) the projector count becomes "1 of y" by its own polling within 2 x `saatDenyut` + 5 s (the time taken is printed);
  (f) a reload of the check-in page, and the list link opened again, show "already marked" with the SAME time text as in (d),
      no form, still one row;
  (g) the staf's sesi page shows the pengguna's display name with the status text of (d);
  (h) a second pengguna has the check-in form open; staf closes the sesi with the two-step close on the projector (closed
      state, no kod element); the second pengguna submits the last kod the projector showed: the closed refusal and the form
      is gone; a reload shows the not-available panel without the sesi title; no row for them, the first row is unchanged;
  (i) no audit row of the sesi holds any kod shown or typed; no horizontal overflow on the projector, the check-in page and
      the sesi page; the result region of (c), (d) and (h) lies fully between the top bar and the bottom bar.
Every sesi this script creates (title prefix `e2e-`) is deleted at the start, at the end and on SIGTERM (`bersihkan` in hadir_sesi.py).
Screenshots (--gambar or $AUTOPILOT_BUKTI_DIR) are named aliran-<face>-<step>-<person>.png.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_aliran.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB. Accounts and password come from packages/teras/benih.json (first
organisation); texts from apps/hadir/mesej/<lang>.json; the default polling interval from apps/hadir/konfig.json.
"""

from __future__ import annotations

import re
import sys
import time
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from playwright.sync_api import Page

from hadir_asas import (ADA_KOD_JS, baris_sesi, buka_sesi, jalan_suite, kod_db, mengandungi_kod, muka_biasa,
                        semak_hasil_tampak, tutup_paparan)
from hadir_daftar import (BORANG, hantar, kehadiran_db, padan_templat, sedia_borang, tanya, teks_hasil, tunggu,
                          tunggu_hasil, zon_org)
from hadir_layout import AKAR, Semakan, baca_json
from hadir_sesi import AWALAN, bersihkan, emel, masuk, ungkapan_kiraan

# The projector is in its current state and shows a kod of `n` digits.
SEMASA_JS = f"(n) => document.querySelector('[data-keadaan]')?.dataset.keadaan === 'semasa' && ({ADA_KOD_JS})(n)"
LIMPAH_JS = "() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]"
JENIS_HASIL = ("berjaya", "kodSalah", "sudahHadir")


def kod_projektor(pg: Page, panjang: int, kumpul: set) -> str:
    """The kod on the staff's projector right now (waits, max 30 s, for the current state); remembered in `kumpul`."""
    for _ in range(3):
        pg.wait_for_function(SEMASA_JS, arg=panjang, timeout=30_000)
        kod = pg.evaluate("() => document.querySelector('[data-kod]')?.textContent.trim() ?? ''")
        if re.fullmatch(rf"[0-9]{{{panjang}}}", kod):
            kumpul.add(kod)
            return kod
    raise RuntimeError("projektor tidak menunjukkan kod yang sah")


def ke_daftar(pg: Page, h: dict, tajuk: str, sid: str) -> None:
    """From the sesi list, open the check-in page by the sesi's link."""
    senarai = f'ul[aria-label="{h["senarai"]["labelSenarai"]}"] > li'
    pg.wait_for_selector(senarai, timeout=60_000)
    pg.locator(senarai).filter(has=pg.locator("h2", has_text=tajuk)).locator("a").first.click()
    pg.wait_for_url(re.compile(rf"/hadir/{re.escape(sid)}$"), timeout=60_000)


class Aliran:
    """One face: the state shared by the steps (browser contexts, sesi id, the kods seen) and one method per step."""

    def __init__(self, s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
        self.s, self.b, self.opts, self.label, self.lang, self.a, self.benih, self.d = s, b, opts, label, lang, a, benih, d
        org = benih["organisasi"][0]
        self.slug, self.db, self.url = org["slug"], Path(a.db), a.url
        self.m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
        self.h = self.m["hadir"]
        self.tajuk = f"{AWALAN}{run}-{label}-aliran"
        self.pengguna = [(x["emel"], x["nama"]) for x in org["ahli"] if x["peranan"] == "pengguna"]
        self.pola = re.compile(ungkapan_kiraan(self.h["paparan"]["kiraan"]).pattern.replace(r"\d+", r"(\d+)"))
        self.kumpul: set[str] = set()
        self.limpah: dict[str, list[int]] = {}
        self.ctxs: list = []
        self.sid = ""
        self.panjang = 0

    def masuk(self, akaun: str) -> Page:
        ctx, pg = masuk(self.b, self.opts, self.url, self.lang, self.slug, akaun, self.benih["kataLaluanDemo"])
        self.ctxs.append(ctx)
        return pg

    def foto(self, pg: Page, langkah: str, orang: str) -> None:
        if self.d is not None:
            pg.screenshot(path=str(self.d / f"aliran-{self.label}-{langkah}-{orang}.png"))

    def ukur(self, pg: Page, nama: str) -> None:
        self.limpah[nama] = pg.evaluate(LIMPAH_JS)

    def baris(self, akaun: str | None = None) -> list[tuple]:
        return [r for r in kehadiran_db(self.db, self.sid) if akaun is None or r[1] == akaun]

    def kiraan(self) -> tuple[int, int] | None:
        r = self.pola.search(self.pg_s.locator("[data-kiraan]").first.inner_text())
        return (int(r.group(1)), int(r.group(2))) if r else None

    def rekod(self, langkah: str, nama: str, lulus: bool, ukuran: dict) -> None:
        self.s.rekod(f"({langkah}) {self.label} {nama}", lulus, ukuran)

    def langkah_a(self) -> bool:
        self.pg_s = self.masuk(emel(self.benih, "staf"))
        sid = buka_sesi(self.s, self.pg_s, self.lang, self.slug, self.url, self.m, self.tajuk, self.label)
        if sid is None:
            return False
        self.sid = sid
        self.panjang = baris_sesi(self.db, sid)["panjang_kod"]
        kod = kod_projektor(self.pg_s, self.panjang, self.kumpul)
        self.pg_s.wait_for_selector("[data-kiraan]", timeout=30_000)
        xy = self.kiraan()
        y = tanya(self.db, "SELECT count(*) FROM jangkaan WHERE sesi_id = ?", sid)[0][0]
        self.rekod("a", "projektor: kod digit sahaja sepanjang panjang_kod, kiraan '0 daripada y' (y = jangkaan)",
                   kod.isdigit() and len(kod) == self.panjang and xy == (0, y) and y >= 1,
                   {"panjang_kod": self.panjang, "digit_dipaparkan": len(kod), "kiraan": xy, "jangkaan": y})
        self.ukur(self.pg_s, "projektor")
        self.y = y
        self.foto(self.pg_s, "a", "staf")
        return True

    def langkah_b(self) -> None:
        self.pg_u = self.masuk(self.pengguna[0][0])
        ke_daftar(self.pg_u, self.h, self.tajuk, self.sid)
        sedia_borang(self.pg_u)
        alamat = self.pg_s.locator("[data-alamat]").first.inner_text().strip()
        u, ua = urlparse(self.pg_u.url), urlparse(alamat)
        tanpa_bahasa = re.sub(r"^/(ms|en)(?=/)", "", u.path)
        self.rekod("b", "pengguna sampai ke halaman tanda hadir dari senarai; URL = alamat projektor, tanpa query, fragmen, kod",
                   u.path.startswith(f"/{self.lang}/") and tanpa_bahasa == ua.path and u.query == "" and u.fragment == ""
                   and ua.query == "" and not any(mengandungi_kod(self.pg_u.url, k) for k in self.kumpul),
                   {"url": u.path, "alamat_projektor": ua.path, "asal_url": f"{u.scheme}://{u.netloc}",
                    "asal_alamat": f"{ua.scheme}://{ua.netloc}", "query": u.query})
        self.foto(self.pg_u, "b", "pengguna")

    def langkah_c(self) -> None:
        tunjuk = kod_projektor(self.pg_s, self.panjang, self.kumpul)
        simpan = set(kod_db(self.db, self.sid)) | {tunjuk}
        salah = next(c for c in (str(i) * self.panjang for i in (1, 2, 3, 4)) if c not in simpan)
        self.kumpul.add(salah)
        hantar(self.pg_u, salah)
        ada = tunggu_hasil(self.pg_u, "kodSalah")
        teks = teks_hasil(self.pg_u) if ada else ""
        self.rekod("c", "kod salah: teks terjemahan 'kodSalah' dalam kawasan keputusan, tiada baris kehadiran",
                   ada and teks == self.m["ralat"]["hadir"]["kodSalah"] and not self.baris(self.pengguna[0][0]),
                   {"teks": teks, "baris": len(self.baris(self.pengguna[0][0]))})
        semak_hasil_tampak(self.s, self.pg_u, "kodSalah", self.label)
        self.foto(self.pg_u, "c", "pengguna")

    def daftar_betul(self) -> tuple[str, int]:
        """Type the kod read from the projector; once more (fresh page, fresh read) if two windows passed. -> (result, tries)."""
        jenis = ""
        for percubaan in (1, 2):
            self.pg_u.reload(wait_until="networkidle")  # clears the result of the step before
            sedia_borang(self.pg_u)
            hantar(self.pg_u, kod_projektor(self.pg_s, self.panjang, self.kumpul))
            self.pg_u.wait_for_selector(", ".join(f'[data-hasil="{j}"]' for j in JENIS_HASIL), timeout=30_000)
            jenis = next(j for j in JENIS_HASIL if self.pg_u.locator(f'[data-hasil="{j}"]').count())
            if jenis != "kodSalah":
                break
        self.t_berjaya = time.monotonic()
        return jenis, percubaan

    def langkah_d(self) -> None:
        pg, h = self.pg_u, self.h["daftar"]
        jenis, percubaan = self.daftar_betul()
        ada = jenis == "berjaya"
        teks = teks_hasil(pg) if ada else ""
        masa_teks = pg.locator("[data-pada]").first.inner_text().strip() if ada else ""
        penanda = pg.locator("[data-status-hadir]").first if ada else None
        st = penanda.get_attribute("data-status-hadir") if penanda else ""
        status_teks = penanda.inner_text().strip() if penanda else ""
        nilai = padan_templat(h["masa"], "pada").match(masa_teks)
        self.masa = nilai.group(1) if nilai else ""
        self.status_teks = self.m["status"]["hadir"].get(st or "", "")
        baris = self.baris(self.pengguna[0][0])
        self.baris_awal = baris
        lokal = datetime.fromtimestamp(baris[0][2] / 1000, ZoneInfo(zon_org(self.db, self.slug))) if baris else None
        cocok = lokal is not None and re.search(rf"(?<!\d){lokal.minute:02d}[:.]{lokal.second:02d}(?!\d)", self.masa) is not None
        self.rekod("d", "kod betul dari projektor: teks berjaya, status, masa tempatan, tepat satu baris",
                   ada and teks == self.m["status"]["hadir"]["berjaya"] and cocok and st in ("hadir", "lewat")
                   and status_teks == h["status"].replace("{status}", self.status_teks)
                   and len(baris) == 1 and baris[0][3] == st and pg.locator(f"{BORANG} input").count() == 0,
                   {"hasil": jenis, "percubaan_baca_projektor": percubaan, "teks": teks, "masa": self.masa, "status": status_teks,
                    "baris": len(baris)})
        semak_hasil_tampak(self.s, pg, "berjaya", self.label)
        self.ukur(pg, "daftar")
        self.foto(pg, "d", "pengguna")

    def langkah_e(self) -> None:
        r = self.ctxs[0].request.get(f"{self.url}/{self.lang}/o/{self.slug}/sesi/{self.sid}/paparan/denyut")
        asal = baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["hadir"]["saatDenyut"]
        selang = int(r.json().get("saatDenyut", asal)) if r.ok else asal
        had = 2 * selang + 5
        sampai = tunggu(lambda: self.kiraan() == (1, self.y), had)
        ambil = round(time.monotonic() - self.t_berjaya, 1)
        self.rekod("e", "kiraan projektor '1 daripada y' melalui polling sendiri dalam 2 x saatDenyut + 5 s",
                   sampai and ambil <= had + 1, {"masa_s": ambil, "had_s": had, "saatDenyut": selang, "kiraan": self.kiraan()})
        self.foto(self.pg_s, "e", "staf")

    def langkah_f(self) -> None:
        pg, h, sh = self.pg_u, self.h, self.m["status"]["hadir"]["sudahHadir"]
        pg.reload(wait_until="networkidle")
        ada = tunggu_hasil(pg, "sudahHadir")
        dari_muat = padan_templat(sh, "pada").match(teks_hasil(pg)) if ada else None
        borang_1 = pg.locator(f"{BORANG} input").count()
        pg.get_by_role("link", name=h["daftar"]["kembali"], exact=True).first.click()
        pg.wait_for_url(re.compile(rf"/o/{re.escape(self.slug)}$"), timeout=60_000)
        ke_daftar(pg, h, self.tajuk, self.sid)
        ada2 = tunggu_hasil(pg, "sudahHadir")
        dari_senarai = padan_templat(sh, "pada").match(teks_hasil(pg)) if ada2 else None
        borang_2 = pg.locator(f"{BORANG} input").count()
        self.rekod("f", "daftar kali kedua: 'sudah hadir' dengan masa yang sama seperti (d), tiada borang, masih satu baris",
                   bool(dari_muat) and bool(dari_senarai) and dari_muat.group(1) == self.masa == dari_senarai.group(1)
                   and borang_1 == 0 and borang_2 == 0 and self.baris(self.pengguna[0][0]) == self.baris_awal,
                   {"masa_d": self.masa, "muat_semula": dari_muat.group(1) if dari_muat else None,
                    "dari_senarai": dari_senarai.group(1) if dari_senarai else None, "borang": [borang_1, borang_2],
                    "baris": len(self.baris(self.pengguna[0][0]))})
        self.foto(pg, "f", "pengguna")

    def langkah_g(self) -> None:
        pg = self.ctxs[0].new_page()
        pg.goto(f"{self.url}/{self.lang}/o/{self.slug}/sesi/{self.sid}", wait_until="networkidle", timeout=120_000)
        nama = self.pengguna[0][1]
        pg.wait_for_selector("li[data-baris]", timeout=60_000)
        baris = pg.locator("li[data-baris]").filter(has=pg.locator('[data-lajur="nama"]', has_text=re.compile(f"^{re.escape(nama)}$")))
        status = baris.first.locator('[data-lajur="status"]').inner_text().strip() if baris.count() else ""
        self.rekod("g", "halaman sesi staf: nama paparan pengguna dengan teks status seperti (d)",
                   baris.count() == 1 and status == self.status_teks, {"nama": nama, "baris": baris.count(), "status": status,
                                                                      "dijangka": self.status_teks})
        self.ukur(pg, "sesi")
        self.foto(pg, "g", "staf")
        pg.close()

    def langkah_h(self) -> None:
        pg_c, h = self.masuk(self.pengguna[1][0]), self.h
        pg_c.goto(f"{self.url}/{self.lang}/o/{self.slug}/hadir/{self.sid}", wait_until="networkidle", timeout=120_000)
        sedia_borang(pg_c)
        terakhir = kod_projektor(self.pg_s, self.panjang, self.kumpul)
        self.kumpul.update(kod_db(self.db, self.sid))
        tutup_paparan(self.pg_s, h["paparan"])
        status = self.pg_s.locator("[data-status]").first.inner_text()
        ada_kod = self.pg_s.locator("[data-kod]").count()
        self.rekod("h", "staf tutup dua langkah: projektor 'ditutup', tiada elemen kod",
                   h["paparan"]["ditutupTajuk"] in status and ada_kod == 0 and baris_sesi(self.db, self.sid)["status"] == "ditutup",
                   {"status": status.replace("\n", " ")[:80], "elemen_kod": ada_kod})
        self.ukur(self.pg_s, "projektor-ditutup")
        self.foto(self.pg_s, "h", "staf")
        hantar(pg_c, terakhir)
        ada = tunggu_hasil(pg_c, "ditutup")
        teks = teks_hasil(pg_c) if ada else ""
        borang = pg_c.locator(f"{BORANG} input").count()
        self.rekod("h", "pengguna kedua hantar kod terakhir: teks 'ditutup', borang dibuang",
                   ada and teks == self.m["ralat"]["hadir"]["sesiDitutup"] and borang == 0, {"teks": teks, "borang": borang})
        semak_hasil_tampak(self.s, pg_c, "ditutup", self.label)
        self.foto(pg_c, "h", "pengguna2")
        pg_c.reload(wait_until="networkidle")
        tdk = h["daftar"]["tidakTersedia"]
        h1 = pg_c.locator("main h1").first.inner_text()
        isi = pg_c.locator("body").inner_text() + pg_c.content()
        baris_c = self.baris(self.pengguna[1][0])
        self.rekod("h", "muat semula: panel 'tidak tersedia' tanpa tajuk sesi; tiada baris untuk pengguna kedua, baris pertama kekal",
                   h1 == tdk["tajuk"] and tdk["teks"] in pg_c.locator("main").inner_text() and self.tajuk not in isi
                   and not baris_c and self.baris(self.pengguna[0][0]) == self.baris_awal,
                   {"h1": h1, "tajuk_sesi_dalam_halaman": self.tajuk in isi, "baris_pengguna_kedua": len(baris_c),
                    "baris_pertama_kekal": self.baris(self.pengguna[0][0]) == self.baris_awal})
        self.ukur(pg_c, "tidak-tersedia")
        self.foto(pg_c, "h-muat-semula", "pengguna2")

    def langkah_i(self) -> None:
        sasaran = [f"sesi:{self.sid}", *[f"kehadiran:{r[0]}" for r in self.baris()]]
        tanda = ",".join("?" * len(sasaran))
        audit = tanya(self.db, f"SELECT sasaran, tindakan, butiran FROM audit WHERE sasaran IN ({tanda}) OR butiran LIKE ?",
                      *sasaran, f"%{self.sid}%")
        teks = [" ".join(str(x or "") for x in r) for r in audit]
        bocor = [k for k in self.kumpul for t in teks if mengandungi_kod(t, k)]
        self.rekod("i", "audit sesi tanpa sebarang kod yang dipaparkan atau ditaip; tiada limpahan mendatar pada semua halaman",
                   len(audit) >= 3 and len(self.kumpul) >= 3 and not bocor
                   and all(sw <= cw for sw, cw in self.limpah.values()) and len(self.limpah) == 5,
                   {"baris_audit": len(audit), "kod_diperiksa": len(self.kumpul), "bocor": len(bocor), "sw_cw": self.limpah})

    def jalan(self) -> None:
        try:
            if not self.langkah_a():
                return
            for langkah in (self.langkah_b, self.langkah_c, self.langkah_d, self.langkah_e, self.langkah_f, self.langkah_g,
                            self.langkah_h, self.langkah_i):
                langkah()
        finally:
            for c in self.ctxs:
                c.close()


def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    Aliran(s, b, opts, label, lang, a, benih, d, run).jalan()


def muka(p) -> list[tuple[str, str, dict]]:
    return [m for m in muka_biasa(p) if m[0] != "1440-ms"]  # iPhone 13 (ms) and 320x640 (en) only


def main() -> int:
    return jalan_suite(__doc__, bersihkan, muka, semak_muka)


if __name__ == "__main__":
    sys.exit(main())

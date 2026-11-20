#!/usr/bin/env python3
"""Hadir settings screen, `/o/<slug>/tetapan` (task 27, R12 R3 R10) — WebKit.

Faces: iPhone 13 (ms), 320x640 (en), 1440x900 (ms). Per face, each check is printed as LULUS/GAGAL with measurements:
  (a) pentadbir: h1, the note (new sesi only), every field with the value stored in the database (stored row merged over the
      `konfig.json` defaults), the grace choice, the checked roles, the type rows (keys in hidden inputs, labels, `maxlength`
      from config), the type header row once, and the nav item "Tetapan" present and current;
  (b) a code length above the config bound and an empty BM label on one row, save: both errors under their own field in the
      face's language, `aria-invalid`, typed values kept, focus on the first invalid field with its whole field between the
      sticky header and the bottom nav, the stored row and the audit log unchanged;
  (c) a valid change (late minutes) and one added type `e2e-<run> BM` / `e2e-<run> EN`: the new row takes focus, the saved
      notice shows, the database holds the new value and the type with a slug key, one new audit row, the form holds the key
      the server gave, and a reload shows the saved values;
  (d) removing a type an `e2e-` sesi uses is refused with the type's label in the face's language; the row and audit are unchanged;
  (e) staf and pengguna: the refusal panel with the back link, no form, no setting value in the HTML, no "Tetapan" nav item;
  (f) layout of the pentadbir page: no horizontal overflow (also at the bottom), targets >= 44 px, the save button is
      overlapped by nothing and sits between the header and the bottom nav.
Screenshots of (a), (b), (e) go to --gambar. Before anything the organisation's `tetapan_hadir` row (or its absence) is saved
and it is restored EXACTLY at the end, on SIGTERM and before each face; the audit rows `tetapan.hadir.simpan` this run created
and every `e2e-` sesi are deleted. Waits are by conditions, never fixed sleeps.

Usage (through the browser queue on the host):
  ~/ops/autopilot/bin/ujian-pelayar.sh python3 e2e/hadir_tetapan.py [--url http://localhost:3102] [--db state/rangka.db]
URL also from HADIR_URL, database from HADIR_DB; screenshots go to --gambar or $AUTOPILOT_BUKTI_DIR. Accounts and password come
from packages/teras/benih.json (first organisation); texts from apps/hadir/mesej/<lang>.json; defaults, bounds and limits
from apps/hadir/konfig.json.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from playwright.sync_api import Page

from hadir_asas import buka_sesi, hidrat_borang, jalan_suite, muka_biasa, sambung
from hadir_kehadiran import semak_susun
from hadir_layout import AKAR, Semakan, baca_json, bulat
from hadir_saya import id_org
from hadir_sesi import bersihkan as bersih_sesi, emel, masuk

TAMAT = 60_000
TINDAKAN = "tetapan.hadir.simpan"
KEADAAN: dict = {"snap": None}  # the saved row, taken once before anything is changed

# The focused field against the two bars, after its position has been the same in two animation frames.
FOKUS_JS = """() => new Promise(selesai => {
  const mula = performance.now();
  let lalu = null;
  const ukur = () => {
    const e = document.activeElement, w = (e.closest('[data-medan], fieldset') || e).getBoundingClientRect();
    const kunci = [w.top, w.bottom].join();
    if (kunci === lalu || performance.now() - mula > 5000) {
      const bar = document.querySelector('[data-bar-rangka]').getBoundingClientRect();
      const nav = document.querySelector('[data-nav-rangka]');
      const tetap = !!nav && getComputedStyle(nav).position === 'fixed';
      selesai({ nama: e.name || '', atas: w.top, bawah: w.bottom, barBawah: bar.bottom,
                ruangBawah: tetap ? nav.getBoundingClientRect().top : innerHeight });
      return;
    }
    lalu = kunci;
    requestAnimationFrame(ukur);
  };
  requestAnimationFrame(ukur);
})"""

NAV_JS = """(label) => [...document.querySelector(`nav[aria-label="${label}"]`).querySelectorAll('a')].map(a => (
  { t: a.innerText.trim().replace(/\\s+/g, ' '), semasa: a.getAttribute('aria-current') === 'page' }))"""

SIMPAN_JS = """() => {
  const k = document.querySelector('main form button[type=submit]'), r = k.getBoundingClientRect();
  const lain = [...document.querySelectorAll('main form input:not([type=hidden]), main form button:not([type=submit]), '
    + 'main form [role=status] p, main a')].map(e => e.getBoundingClientRect()).filter(x => x.width > 0 && x.height > 0);
  const tindih = lain.filter(x => x.left < r.right && r.left < x.right && x.top < r.bottom && r.top < x.bottom).length;
  const nav = document.querySelector('[data-nav-rangka]');
  const tetap = !!nav && getComputedStyle(nav).position === 'fixed';
  return { tindih, atas: r.top, bawah: r.bottom, barBawah: document.querySelector('[data-bar-rangka]').getBoundingClientRect().bottom,
           navAtas: tetap ? nav.getBoundingClientRect().top : innerHeight };
}"""

NILAI_JS = "(nama) => [...document.querySelectorAll(`input[name=\"${nama}\"]`)].map(e => e.value)"


# --- the stored settings row: saved, compared, restored -------------------------------------------------------------

def baris_db(db: Path, org: str) -> tuple | None:
    with sambung(db) as c:
        return c.execute("SELECT data, dikemas_kini_pada FROM tetapan_hadir WHERE organisasi_id = ?", (org,)).fetchone()


def maks_audit(db: Path) -> int:
    with sambung(db) as c:
        return c.execute("SELECT COALESCE(MAX(id), 0) FROM audit").fetchone()[0]


def bil_audit(db: Path, org: str, sejak: int) -> int:
    with sambung(db) as c:
        return c.execute("SELECT count(*) FROM audit WHERE organisasi_id = ? AND tindakan = ? AND id > ?",
                         (org, TINDAKAN, sejak)).fetchone()[0]


def efektif(db: Path, org: str, lalai: dict) -> dict:
    """What the app reads: the stored row merged over the defaults of konfig.json."""
    baris = baris_db(db, org)
    return {**lalai, **(json.loads(baris[0]) if baris else {})}


def pulih(db: Path) -> None:
    """Put the row back exactly as it was and drop the audit rows of this run."""
    k = KEADAAN["snap"]
    with sambung(db) as c:
        c.execute("DELETE FROM audit WHERE organisasi_id = ? AND tindakan = ? AND id > ?", (k["org"], TINDAKAN, k["audit_id"]))
        c.execute("DELETE FROM tetapan_hadir WHERE organisasi_id = ?", (k["org"],))
        if k["baris"] is not None:
            c.execute("INSERT INTO tetapan_hadir (organisasi_id, data, dikemas_kini_pada) VALUES (?, ?, ?)",
                      (k["org"], *k["baris"]))
        c.commit()


def bersih(db: Path | None) -> int:
    """First call: delete old e2e sesi and take the snapshot. Later calls (end, SIGTERM): delete e2e sesi and restore."""
    n = bersih_sesi(db)
    if db is None or not db.exists():
        return n
    if KEADAAN["snap"] is None:
        org = id_org(db, baca_json(AKAR / "packages/teras/benih.json")["organisasi"][0]["slug"])
        KEADAAN["snap"] = {"org": org, "baris": baris_db(db, org), "audit_id": maks_audit(db)}
    else:
        pulih(db)
    return n


# --- small page helpers ---------------------------------------------------------------------------------------------

def muat(pg: Page, url: str) -> None:
    pg.goto(url, wait_until="networkidle", timeout=120_000)
    pg.wait_for_selector("main h1", timeout=TAMAT)
    hidrat_borang(pg)


def gambar(pg: Page, d: Path | None, nama: str) -> None:
    if d is not None:
        pg.screenshot(path=str(d / f"hadir-tetapan-{nama}.png"), full_page=True)


def simpan(pg: Page, nama: str) -> None:
    pg.get_by_role("button", name=nama, exact=True).click()


def teks_ralat(pg: Page, medan: str) -> str:
    """The error text under a field, found through the input's own aria-describedby."""
    desc = (pg.locator(f'input[name="{medan}"]').first.get_attribute("aria-describedby") or "").split()
    for i in desc:
        if i.endswith("-ralat"):
            return pg.locator(f'[id="{i}"]').inner_text().strip()
    return ""


def nav_teks(pg: Page, label: str) -> list[dict]:
    return pg.evaluate(NAV_JS, label)


def semak_muka(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, run: int) -> None:
    url, slug, db = a.url, benih["organisasi"][0]["slug"], Path(a.db)
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    t, ralat = m["hadir"]["tetapan"], m["ralat"]["hadir"]["tetapan"]
    konfig = baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]
    had, borang = konfig["hadirHad"], konfig["borang"]
    nav = m["hadir"]["nav"]
    lebar = opts.get("viewport", {}).get("width", 0)
    org, kata = KEADAAN["snap"]["org"], benih["kataLaluanDemo"]
    halaman = f"{url}/{lang}/o/{slug}/tetapan"
    pulih(db)  # every face starts from the saved row
    audit0 = maks_audit(db)
    ef = efektif(db, org, konfig["hadir"])

    ctx, pg = masuk(b, opts, url, lang, slug, emel(benih, "pentadbir"), kata)
    muat(pg, halaman)

    # (a) every field shows the stored value; the nav item is there and current.
    angka = {n: (pg.get_by_label(t["medan"][n]["label"], exact=True).count() == 1
                 and pg.get_by_label(t["medan"][n]["label"], exact=True).input_value() == str(ef[n])) for n in had}
    grace = pg.locator('input[name="grace"]:checked').get_attribute("value") == str(ef["grace"])
    pilihan = all(pg.get_by_label(t["medan"]["grace"]["pilihan"][k], exact=True).count() == 1 for k in ("tidak", "ya"))
    peranan = sorted(pg.eval_on_selector_all('input[name="peranJangkaan"]:checked', "els => els.map(e => e.value)"))
    kunci, ms, en = (pg.evaluate(NILAI_JS, n) for n in ("jenisKunci", "jenisMs", "jenisEn"))
    jenis_db = [(j["kunci"], j["label"]["ms"], j["label"]["en"]) for j in ef["jenisSesi"]]
    maksp = pg.eval_on_selector_all('input[name="jenisMs"], input[name="jenisEn"]', "els => els.map(e => e.maxLength)")
    kepala = pg.locator("[data-kepala-jenis]").count()
    item = nav_teks(pg, nav["label"])
    semasa = [i["t"] for i in item if i["semasa"]]
    h1, nota = pg.locator("main h1").first.inner_text().strip(), pg.locator("[data-nota-tetapan]").inner_text().strip()
    s.rekod(f"(a) {label} pentadbir: h1, nota, nilai medan = pangkalan data, jenis, baris kepala sekali, nav 'Tetapan' semasa",
            h1 == t["tajuk"] and nota == t["nota"] and all(angka.values()) and grace and pilihan
            and peranan == sorted(ef["peranJangkaan"]) and list(zip(kunci, ms, en)) == jenis_db
            and bool(maksp) and set(maksp) == {borang["panjangLabelJenisMaks"]} and kepala == 1
            and [i["t"] for i in item] == [nav[i["kunci"]] for i in konfig["navigasi"]] and semasa == [nav["tetapan"]],
            {"h1": h1, "nota": nota, "angka": angka, "grace": grace, "peranan": peranan, "jenis_ui": len(ms),
             "jenis_db": len(jenis_db), "maxlength": sorted(set(maksp)), "kepala": kepala, "nav": item})
    gambar(pg, d, f"{label}-a-pentadbir")

    # (b) two mistakes: both errors under their fields, focus on the first, nothing saved.
    sebelum = baris_db(db, org)
    salah = str(had["panjangKod"]["maks"] + 1)
    kod = pg.get_by_label(t["medan"]["panjangKod"]["label"], exact=True)
    kod.fill(salah)
    pg.locator('input[name="jenisMs"]').first.fill("")
    simpan(pg, t["simpan"])
    pg.wait_for_function("() => document.activeElement && document.activeElement.name === 'panjangKod'", timeout=30_000)
    r_kod, r_ms = teks_ralat(pg, "panjangKod"), teks_ralat(pg, "jenisMs")
    kotak = pg.evaluate(FOKUS_JS)
    tampak = kotak["atas"] >= kotak["barBawah"] - 0.5 and kotak["bawah"] <= kotak["ruangBawah"] + 0.5
    invalid = [pg.locator(f'input[name="{n}"]').first.get_attribute("aria-invalid") for n in ("panjangKod", "jenisMs")]
    s.rekod(f"(b) {label} panjang kod di luar had + label BM kosong -> dua ralat di bawah medan sendiri, aria-invalid, nilai kekal",
            r_kod == ralat["panjangKod"] and r_ms == ralat["labelKosong"] and invalid == ["true", "true"]
            and kod.input_value() == salah and pg.locator('input[name="jenisMs"]').first.input_value() == ""
            and pg.locator('input[name="jenisEn"]').first.input_value() == en[0],
            {"kod": r_kod, "ms": r_ms, "invalid": invalid, "disalah": salah})
    s.rekod(f"(b) {label} fokus pada medan salah pertama (panjangKod), seluruh medan antara header dan nav bawah, "
            "pangkalan data dan audit tidak berubah",
            kotak["nama"] == "panjangKod" and tampak and baris_db(db, org) == sebelum and bil_audit(db, org, audit0) == 0,
            bulat(kotak))
    gambar(pg, d, f"{label}-b-ralat")
    semak_susun(s, pg, lebar, label, "tetapan dengan ralat")

    # (c) a valid change and one new type.
    muat(pg, halaman)
    lewat = had["lewatMinit"]["min"] if ef["lewatMinit"] != had["lewatMinit"]["min"] else had["lewatMinit"]["min"] + 1
    pg.get_by_label(t["medan"]["lewatMinit"]["label"], exact=True).fill(str(lewat))
    bil = pg.locator('input[name="jenisMs"]').count()
    pg.get_by_role("button", name=t["jenis"]["tambah"], exact=True).click()
    pg.wait_for_function("(n) => document.querySelectorAll('input[name=jenisMs]').length === n + 1 && document.activeElement === "
                         "[...document.querySelectorAll('input[name=jenisMs]')].at(-1)", arg=bil, timeout=30_000)
    baru_ms, baru_en = f"e2e-{run} BM", f"e2e-{run} EN"
    pg.locator('input[name="jenisMs"]').nth(bil).fill(baru_ms)
    pg.locator('input[name="jenisEn"]').nth(bil).fill(baru_en)
    simpan(pg, t["simpan"])
    pg.wait_for_selector("[data-disimpan]", timeout=30_000)
    notis = pg.locator("[data-disimpan]").inner_text().strip()
    kini = efektif(db, org, konfig["hadir"])
    ada = [j for j in kini["jenisSesi"] if j["label"] == {"ms": baru_ms, "en": baru_en}]
    kunci_baru = pg.evaluate(NILAI_JS, "jenisKunci")[-1]
    s.rekod(f"(c) {label} ubah minit lewat + tambah jenis -> notis disimpan, pangkalan data ada nilai dan jenis berkunci slug, satu audit",
            notis == t["disimpan"] and kini["lewatMinit"] == lewat and len(ada) == 1
            and re.fullmatch(r"[a-z0-9-]+", ada[0]["kunci"]) is not None
            and [j["kunci"] for j in kini["jenisSesi"][:-1]] == [x[0] for x in jenis_db]
            and kunci_baru == ada[0]["kunci"] and bil_audit(db, org, audit0) == 1,
            {"notis": notis, "lewat": lewat, "jenis_baru": ada, "kunci_dalam_borang": kunci_baru,
             "audit": bil_audit(db, org, audit0)})
    muat(pg, halaman)
    s.rekod(f"(c) {label} muat semula: nilai dan jenis baharu kekal",
            pg.get_by_label(t["medan"]["lewatMinit"]["label"], exact=True).input_value() == str(lewat)
            and pg.evaluate(NILAI_JS, "jenisMs")[-1] == baru_ms and pg.evaluate(NILAI_JS, "jenisEn")[-1] == baru_en,
            {"jenis": len(pg.evaluate(NILAI_JS, "jenisMs"))})

    # (d) the type an e2e sesi uses cannot be removed.
    pulih(db)
    audit1 = maks_audit(db)
    pertama = ef["jenisSesi"][0]
    nama_jenis = pertama["label"][lang]
    if buka_sesi(s, pg, lang, slug, url, m, f"e2e-{run}-{label}-tetapan", label, tanda="d") is not None:
        muat(pg, halaman)
        sebelum = baris_db(db, org)
        pg.get_by_role("button", name=t["jenis"]["buangLabel"].replace("{label}", nama_jenis), exact=True).click()
        simpan(pg, t["simpan"])
        pg.wait_for_selector('[id$="-jenis-ralat"]', timeout=30_000)
        teks = pg.locator('[id$="-jenis-ralat"]').first.inner_text().strip()
        s.rekod(f"(d) {label} buang jenis yang dipakai sesi -> ditolak dengan label '{nama_jenis}', pangkalan data dan audit tidak berubah",
                teks == ralat["jenisDiguna"].replace("{label}", nama_jenis) and baris_db(db, org) == sebelum
                and bil_audit(db, org, audit1) == 0, {"teks": teks, "jenis": pertama["kunci"]})
    ctx.close()

    # (e) staf and pengguna: refusal panel, no form, no setting value, no nav item.
    nama_medan = [t["medan"][n]["label"] for n in had]
    # Markup that only the form renders, searched in the raw HTML. The note and the field labels are message texts: every
    # page ships the whole message catalogue to the client (`NextIntlClientProvider`), so they are searched in the text the
    # page SHOWS instead.
    bocor_cari = ['name="panjangKod"', "jenisKunci", "data-borang-tetapan",
                  *[f'value="{x}"' for j in ef["jenisSesi"] for x in (j["label"]["ms"], j["label"]["en"])]]
    tampak_cari = [t["nota"], *nama_medan]
    kekal = [nav[i["kunci"]] for i in konfig["navigasi"] if "perlu" not in i]
    for peranan_akaun in ("staf", "pengguna"):
        c2, p2 = masuk(b, opts, url, lang, slug, emel(benih, peranan_akaun), kata)
        p2.goto(halaman, wait_until="networkidle", timeout=120_000)
        p2.wait_for_selector("main h1", timeout=TAMAT)
        html = c2.request.get(halaman).text() + p2.content()
        tampak = p2.locator("body").inner_text()
        bocor = [x for x in bocor_cari if x in html] + [x for x in tampak_cari if x in tampak]
        pautan = p2.locator("main a")
        item2 = [i["t"] for i in nav_teks(p2, nav["label"])]
        s.rekod(f"(e) {label} {peranan_akaun}: panel tolak dengan pautan balik, tiada borang, tiada nilai tetapan dalam HTML, tiada 'Tetapan' dalam nav",
                p2.locator("main h1").first.inner_text().strip() == t["tiadaAkses"]["tajuk"]
                and pautan.count() == 1 and pautan.first.inner_text().strip() == t["tiadaAkses"]["pulang"]
                and (pautan.first.get_attribute("href") or "").endswith(f"/o/{slug}")
                and p2.locator("main form, main input").count() == 0 and not bocor and item2 == kekal,
                {"h1": p2.locator("main h1").first.inner_text().strip(), "pautan": pautan.count(), "bocor": bocor, "nav": item2})
        gambar(p2, d, f"{label}-e-{peranan_akaun}")
        c2.close()

    # (f) layout of the pentadbir page, with the save button measured at the end of the page.
    c3, p3 = masuk(b, opts, url, lang, slug, emel(benih, "pentadbir"), kata)
    muat(p3, halaman)
    semak_susun(s, p3, lebar, label, "tetapan (pentadbir)")
    p3.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)")
    u = p3.evaluate(SIMPAN_JS)
    s.rekod(f"(f) {label} butang simpan: tiada yang bertindih, antara header dan nav bawah di hujung halaman",
            u["tindih"] == 0 and u["atas"] >= u["barBawah"] - 0.5 and u["bawah"] <= u["navAtas"] + 0.5, bulat(u))
    c3.close()


def main() -> int:
    return jalan_suite(__doc__, bersih, muka_biasa, semak_muka)


if __name__ == "__main__":
    sys.exit(main())

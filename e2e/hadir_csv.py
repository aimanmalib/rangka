"""CSV export of the attendance report (task 33, R13 R14, P12 P17) — WebKit, called at the end of each face of
`hadir_laporan.py` (the way `tempah_laporan.py` calls `tempah_csv.py`). It reuses that suite's `e2e-` sesi: A (closed, an
expected `hadir`, an expected `lewat`, an extra) and B (open), and adds, for the face: a MANUAL kehadiran (`manual = 1`,
`ditanda_oleh` = the staf) for a second expected person of A, a closed sesi titled `=HYPERLINK(...)` with one expected
person and no kehadiran, and a closed sesi with nobody expected (the title of A and B is built by the form, which cannot be
extended to a formula and still be an `e2e-` sesi). Everything added is deleted at the end of the face; the shared cleanup
(`bersih_tambahan`) does the same at start and on SIGTERM. The expected file rows come from the database (`hadir_csv_data`).
Checks per face, each LULUS/GAGAL with the measured values:
  (a) staf and pengguna: all three CSV URLs answer 403 text/plain with no `e2e-` title and no member name, no audit row added;
  (b) pentadbir: three download links in the export area (in order, right href); each click downloads a file that starts with
      the UTF-8 BOM, whose header row is the translated column labels of that kind in order, with the expected file name;
  (c) `sesi` file: every row equals the oracle (counts, absent = expected without a row, extras, percentage to one decimal with a
      point, EMPTY for the open sesi and the sesi with nobody expected, final word, type label, local date and times);
  (d) `orang` file: the rows of the `lewat` and the `hadir` person equal the oracle; the lewat person counts A as attended and B
      only in the not-final column;
  (e) `kehadiran` file: the rows of A, B and the added sesi equal the oracle (a row per kehadiran, an absent row per expected
      person without one in a FINAL sesi, none for B), the manual flag, the extra label, local check-in time `HH:mm`;
  (f) the formula title is `'=HYPERLINK(` wherever it is listed; no cell of any file starts with `=`, `+`, `-` or `@`;
  (g) no kod of an `e2e-` sesi (read right after each download) in any file or audit row; no `kod` key in the audit rows;
  (h) one `laporan.hadir.eksport` audit row per download, `sasaran` = `laporan:<tempoh>:<dari>:<hingga>`, `butiran.baris` = kind;
  (i) a week far in the past: no download link, the three controls are `aria-disabled="true"` text with the reason, no overflow;
  (j) export area layout: each link >= 44 px tall, no page overflow, no two links overlap.
Screenshot of the export area per face: `hadir-csv-<face>.png` in --gambar. Waits are by conditions, never fixed sleeps.
"""

from __future__ import annotations

import json
import re
import time
from datetime import datetime, timedelta
from pathlib import Path
from types import SimpleNamespace as NS
from zoneinfo import ZoneInfo

import hadir_csv_data as dd
from hadir_asas import bil_sesi_dalam, julat_minggu, rajah_orang
from hadir_kehadiran import id_dan_nama
from hadir_layout import AKAR, Semakan, baca_json
from hadir_saya import id_org, pada_db, zon_org
from hadir_sesi import AWALAN, emel, masuk

TAMAT = 60_000
bersih_tambahan = dd.bersih_tambahan  # for the shared cleanup of hadir_laporan.py

# The columns of each file, in order: the keys under `hadir.laporan.csv.lajur` (the format of the file, as the design lists it).
KUNCI = {
    "sesi": ["tarikh", "mula", "tamat", "tajuk", "jenis", "muktamad", "dijangka", "hadir", "lewat", "tidakHadir", "tambahan",
             "peratus"],
    "orang": ["nama", "sesiDijangka", "sesiHadir", "peratus", "sesiBelumMuktamad"],
    "kehadiran": ["tarikh", "mula", "tajuk", "jenis", "nama", "status", "masaDaftar", "peserta", "manual", "muktamad"],
}

UKUR_JS = """() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
  kotak: [...document.querySelectorAll('[data-eksport] a[data-csv]')].map(a => { const r = a.getBoundingClientRect();
    return { k: a.dataset.csv, href: a.getAttribute('href'), unduh: a.hasAttribute('download'),
             l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height }; }) })"""

MATI_JS = """() => { const e = document.querySelector('[data-eksport]'), g = document.documentElement;
  return { keadaan: e ? e.dataset.eksport : null, pautan: e ? e.querySelectorAll('a').length : -1,
    mati: e ? [...e.querySelectorAll('[data-csv]')].map(x => ({ k: x.dataset.csv, aria: x.getAttribute('aria-disabled'),
      href: x.getAttribute('href'), tag: x.tagName })) : [],
    teks: e ? e.innerText.replace(/\\s+/g, ' ') : '', sw: g.scrollWidth, cw: g.clientWidth }; }"""


def semak_csv(s: Semakan, b, opts: dict, label: str, lang: str, a, benih: dict, d: Path | None, sid_a: str, sid_b: str) -> None:
    url, slug, db = a.url, benih["organisasi"][0]["slug"], Path(a.db)
    m = baca_json(AKAR / f"apps/hadir/mesej/{lang}.json")
    k, lap = m["hadir"]["laporan"]["csv"], m["hadir"]["laporan"]
    mula_minggu = baca_json(AKAR / "apps/hadir/konfig.json")["tetapan"]["laporan"]["mulaMinggu"]
    org_id, zon = id_org(db, slug), zon_org(db, slug)
    hari = datetime.now(ZoneInfo(zon)).date()
    awal, dari_ms, hingga_ms = julat_minggu(zon, mula_minggu, hari)
    hingga = awal + timedelta(days=6)
    ahli = benih["organisasi"][0]["ahli"]
    staf_id, _ = id_dan_nama(db, emel(benih, "staf"))
    p_id, _ = id_dan_nama(db, emel(benih, "pengguna"))
    lain_id, _ = id_dan_nama(db, next(x["emel"] for x in ahli if x["nama"] == "Pengguna Cempaka 2"))
    dd.mula_larian()
    t = dd.tambah(db, org_id, sid_a, staf_id, int(time.time()), label)
    c = NS(s=s, b=b, opts=opts, label=label, lang=lang, d=d, url=url, slug=slug, db=db, org=org_id, zon=zon, m=m, k=k, lap=lap,
           benih=benih, kata=benih["kataLaluanDemo"], lebar=opts.get("viewport", {}).get("width", 0), hari=hari,
           awal=awal.isoformat(), hingga=hingga.isoformat(), mula_minggu=mula_minggu, dari_ms=dari_ms, hingga_ms=hingga_ms,
           sasaran=f"laporan:minggu:{awal}:{hingga}", t=t, staf_id=staf_id, p_id=p_id, lain_id=lain_id,
           nama_ahli=[x["nama"] for x in ahli], kod=set(), mentah=[],
           sesi={"A": sid_a, "B": sid_b, "F": t["fid"], "K": t["kid"]},
           teks={"ya": k["ya"], "muktamad": k["muktamad"], "belum": lap["belumMuktamad"], "dijangka": k["peserta"]["dijangka"],
                 "tambahan": k["peserta"]["tambahan"], "status": m["status"]["hadir"]})
    c.halaman = f"{url}/{lang}/o/{slug}/laporan?tempoh=minggu&tarikh={hari}"
    try:
        semak_ditolak(c)
        ctx, pg = masuk(b, opts, url, lang, slug, emel(benih, "pentadbir"), c.kata)
        try:
            pg.goto(c.halaman, wait_until="networkidle", timeout=120_000)
            pg.wait_for_selector('[data-eksport="aktif"] a[data-csv]', timeout=TAMAT)
            semak_susun_eksport(c, pg)
            fail = muat_turun_semua(c, pg)
            semak_fail(c, fail)
            semak_kosong(c, pg)
        finally:
            ctx.close()
    finally:
        dd.buang(db, t)


def csv_url(c: NS, kind: str) -> str:
    return f"{c.url}/{c.lang}/o/{c.slug}/laporan/csv?tempoh=minggu&tarikh={c.hari}&baris={kind}"


# (a) staf and pengguna are refused with plain text and nothing is audited.
def semak_ditolak(c: NS) -> None:
    sebelum = len(dd.audit_eksport(c.db, c.org))
    hasil, semua = {}, True
    for peranan in ("staf", "pengguna"):
        ctx, _pg = masuk(c.b, c.opts, c.url, c.lang, c.slug, emel(c.benih, peranan), c.kata)
        for kind in KUNCI:
            r = ctx.request.get(csv_url(c, kind), max_redirects=0)
            badan, jenis = r.text(), r.headers.get("content-type", "")
            semua &= (r.status == 403 and jenis.startswith("text/plain") and AWALAN not in badan and "HYPERLINK" not in badan
                      and not any(n in badan for n in c.nama_ahli))
            hasil[f"{peranan}/{kind}"] = {"status": r.status, "jenis": jenis, "badan": badan[:50]}
        ctx.close()
    selepas = len(dd.audit_eksport(c.db, c.org))
    c.s.rekod(f"(a) {c.label} staf dan pengguna: tiga URL CSV 403 text/plain tanpa tajuk e2e- atau nama, tiada audit baharu",
              semua and selepas == sebelum, {"jawapan": hasil, "audit_sebelum": sebelum, "audit_selepas": selepas})


# (b) the links, (j) their layout, and the screenshot.
def semak_susun_eksport(c: NS, pg) -> None:
    kawasan = pg.locator("[data-eksport]")
    kawasan.scroll_into_view_if_needed()
    u = pg.evaluate(UKUR_JS)
    kotak = u["kotak"]
    asas = f"/{c.lang}/o/{c.slug}/laporan/csv?"
    href_ok = [x["k"] for x in kotak] == list(KUNCI) and all(
        x["href"].startswith(asas) and f"baris={x['k']}" in x["href"] and "tempoh=minggu" in x["href"]
        and f"tarikh={c.hari}" in x["href"] and x["unduh"] for x in kotak)
    c.s.rekod(f"(b) {c.label} kawasan eksport: tiga pautan muat turun ikut urutan {list(KUNCI)}, href betul", href_ok,
              {"pautan": [(x["k"], x["href"]) for x in kotak]})
    kecil = [(x["k"], round(x["h"], 1)) for x in kotak if x["h"] < 43.5]
    bertindih = [(x["k"], y["k"]) for i, x in enumerate(kotak) for y in kotak[i + 1:]
                 if min(x["r"], y["r"]) - max(x["l"], y["l"]) > 0.5 and min(x["b"], y["b"]) - max(x["t"], y["t"]) > 0.5]
    c.s.rekod(f"(j) {c.label} pautan eksport >= 44 px tinggi, tidak bertindih, halaman tanpa limpahan ({c.lebar} px)",
              len(kotak) == 3 and not kecil and not bertindih and u["sw"] <= u["cw"],
              {"tinggi": [round(x["h"], 1) for x in kotak], "kecil": kecil, "bertindih": bertindih,
               "sw_cw": [u["sw"], u["cw"]]})
    if c.d is not None:
        kawasan.screenshot(path=str(c.d / f"hadir-csv-{c.label}.png"))


# (h) one download per kind, the audit row of each, and the kod of the open sesi read right after.
def muat_turun_semua(c: NS, pg) -> dict:
    fail, rekod = {}, []
    for kind in KUNCI:
        sebelum = len(dd.audit_sasaran(c.db, c.org, c.sasaran))
        with pg.expect_download(timeout=TAMAT) as muat:
            pg.locator(f'[data-eksport] a[data-csv="{kind}"]').click()
        data = Path(muat.value.path()).read_bytes()
        c.kod |= dd.kod_e2e(c.db)
        c.mentah.append(data.decode("utf-8-sig"))
        audit = dd.audit_sasaran(c.db, c.org, c.sasaran)
        fail[kind] = (data, muat.value.suggested_filename)
        rekod.append({"jenis": kind, "sebelum": sebelum, "selepas": len(audit), "baris": audit[-1].get("baris") if audit else None})
    jumlah = len(dd.audit_eksport(c.db, c.org, c.t["mula"]))
    c.s.rekod(f"(h) {c.label} satu audit {dd.EKSPORT} setiap muat turun, sasaran '{c.sasaran}', butiran.baris = jenis",
              all(r["selepas"] == r["sebelum"] + 1 and r["baris"] == r["jenis"] for r in rekod) and jumlah == len(KUNCI),
              {"muat_turun": rekod, "baris_audit_sejak_muka_ini": jumlah})
    return fail


def semak_fail(c: NS, fail: dict) -> None:
    k, rows = c.k, {}
    for kind, (data, nama) in fail.items():
        rows[kind] = dd.baca_csv(data)
        kepala = [k["lajur"][x] for x in KUNCI[kind]]
        nama_jangka = (k["namaFail"].replace("{slug}", c.slug).replace("{baris}", kind).replace("{dari}", c.awal)
                       .replace("{hingga}", c.hingga) + ".csv")
        c.s.rekod(f"(b) {c.label} fail {kind}: bermula BOM UTF-8, kepala = label lajur ({c.lang}) ikut urutan, nama fail",
                  data.startswith(b"\xef\xbb\xbf") and rows[kind][:1] == [kepala] and nama == nama_jangka
                  and all(len(r) == len(kepala) for r in rows[kind]),
                  {"awal": data[:6].hex(), "kepala": rows[kind][:1], "jangka": kepala, "nama": nama, "nama_jangka": nama_jangka,
                   "baris": len(rows[kind]) - 1})
    sekarang = int(time.time() * 1000)
    semak_sesi(c, rows["sesi"], sekarang)
    semak_orang(c, rows["orang"], sekarang)
    semak_kehadiran(c, rows["kehadiran"], sekarang)
    semak_formula(c, rows)
    semak_kod(c)


def semak_sesi(c: NS, rows: list, sekarang: int) -> None:
    dapat = {r[3]: r for r in rows[1:] if len(r) == 12}
    jangka = {n: dd.baris_sesi(c.db, c.org, sid, c.zon, c.lang, c.teks, sekarang) for n, sid in c.sesi.items()}
    beza = {n: {"fail": dapat.get(j[3]), "jangka": j} for n, j in jangka.items() if dapat.get(j[3]) != j}
    c.s.rekod(f"(c) {c.label} fail sesi: baris A (ditutup), B (dibuka), formula, tanpa dijangka = pangkalan data (kiraan, tidak hadir, "
              "tambahan, peratus, status akhir, jenis, masa tempatan)", not beza, {"beza": beza} if beza else {"baris": jangka})
    peratus = {n: (dapat.get(j[3]) or [""] * 12)[11] for n, j in jangka.items()}
    c.s.rekod(f"(c) {c.label} peratus: A satu perpuluhan bertitik, formula '0.0', KOSONG untuk B (dibuka) dan sesi tanpa dijangka; "
              "perkataan akhir dan belum muktamad",
              re.fullmatch(r"\d{1,3}\.\d", peratus["A"]) is not None and peratus["F"] == "0.0" and peratus["B"] == ""
              and peratus["K"] == "" and jangka["A"][5] == c.teks["muktamad"] and jangka["B"][5] == c.teks["belum"]
              and (dapat.get(jangka["B"][3]) or [""] * 6)[5] == c.teks["belum"] and jangka["K"][6] == "0",
              {"peratus": peratus, "akhir": {n: j[5] for n, j in jangka.items()}, "dijangka_K": jangka["K"][6]})


def semak_orang(c: NS, rows: list, sekarang: int) -> None:
    hasil, ok = {}, True
    for nama, pid in (("lewat", c.lain_id), ("hadir", c.p_id)):
        o = rajah_orang(c.db, c.org, pid, c.dari_ms, c.hingga_ms, sekarang)
        orang = dd.nama_pengguna(c.db, pid)
        jangka = [orang, str(o["dijangka"]), str(o["hadirJumlah"]), "" if o["peratus"] is None else str(o["peratus"]),
                  str(o["belumMuktamad"])]
        dapat = [r for r in rows[1:] if r[:1] == [orang]]
        bermakna = o["hadirJumlah"] >= 1 and o["belumMuktamad"] >= 1 and (nama != "lewat" or o["lewat"] >= 1)
        ok &= dapat == [jangka] and bermakna
        hasil[nama] = {"fail": dapat, "jangka": jangka, "lewat": o["lewat"], "bermakna": bermakna}
    c.s.rekod(f"(d) {c.label} fail orang: baris orang 'lewat' (A dikira hadir) dan 'hadir' = pangkalan data; B hanya di lajur "
              "belum muktamad", ok, hasil)


def semak_kehadiran(c: NS, rows: list, sekarang: int) -> None:
    tajuk = {n: dd.jaga(dd.info_sesi(c.db, sid)["tajuk"]) for n, sid in c.sesi.items()}
    dapat = sorted(r for r in rows[1:] if len(r) == 10 and r[2] in tajuk.values())
    jangka = sorted(r for sid in c.sesi.values()
                    for r in dd.baris_kehadiran(c.db, c.org, sid, c.zon, c.lang, c.teks, sekarang))
    ikut = {n: sum(1 for r in dapat if r[2] == t) for n, t in tajuk.items()}
    tidak = c.teks["status"]["tidakHadir"]
    ada_tidak_b = any(r[5] == tidak for r in dapat if r[2] == tajuk["B"])
    c.s.rekod(f"(e) {c.label} fail kehadiran: baris sesi A, B, formula, tanpa dijangka = pangkalan data (satu baris setiap "
              "kehadiran, satu baris tidak hadir setiap orang dijangka tanpa rekod dalam sesi muktamad, tiada untuk B)",
              dapat == jangka and not ada_tidak_b and ikut["K"] == 0,
              {"bilangan": ikut, "tidak_hadir_B": ada_tidak_b, "fail_tak_sama": [r for r in dapat if r not in jangka][:3],
               "jangka_tak_ada": [r for r in jangka if r not in dapat][:3]})
    orang, staf = dd.nama_pengguna(c.db, c.t["orang"]), dd.nama_pengguna(c.db, c.staf_id)
    baris_a = [r for r in dapat if r[2] == tajuk["A"]]
    manual = [r for r in baris_a if r[4] == orang]
    tambahan = [r for r in baris_a if r[4] == staf]
    hari_pada, jam_pada = dd.tempatan(pada_db(c.db, c.sesi["A"], c.t["orang"]), c.zon)
    hari_mula = dd.tempatan(dd.info_sesi(c.db, c.sesi["A"])["mula"], c.zon)[0]
    jangka_masa = jam_pada if hari_pada == hari_mula else f"{hari_pada} {jam_pada}"
    c.s.rekod(f"(e) {c.label} baris manual bertanda '{c.teks['ya']}', baris tambahan berlabel '{c.teks['tambahan']}', masa daftar "
              f"tempatan ({c.zon}) = pada pangkalan data",
              len(manual) == 1 and manual[0][8] == c.teks["ya"] and manual[0][6] == jangka_masa and len(tambahan) == 1
              and tambahan[0][7] == c.teks["tambahan"] and tambahan[0][8] == "" and all(r[8] == "" for r in baris_a if r not in manual),
              {"manual": manual, "tambahan": tambahan, "masa_jangka": jangka_masa})


def semak_formula(c: NS, rows: dict) -> None:
    formula = c.t["ftajuk"]
    ada = {"sesi": sum(1 for r in rows["sesi"][1:] if r[3:4] == ["'" + formula]),
           "kehadiran": sum(1 for r in rows["kehadiran"][1:] if r[2:3] == ["'" + formula])}
    mentah = sum(1 for sel in (x for baris in rows.values() for r in baris for x in r) if sel == formula)
    bermula = [(kind, i, j) for kind, baris in rows.items() for i, r in enumerate(baris) for j, x in enumerate(r)
               if x[:1] in ("=", "+", "-", "@")]
    c.s.rekod(f"(f) {c.label} tajuk formula bermula petik tunggal dalam setiap fail yang menyenaraikannya (sesi, kehadiran); "
              "tiada sel bermula dengan = + - @", ada == {"sesi": 1, "kehadiran": 1} and mentah == 0 and not bermula,
              {"dalam_fail": ada, "tanpa_petik": mentah, "sel_bermula_simbol": bermula[:5]})


def semak_kod(c: NS) -> None:
    teks = "\n".join(c.mentah)
    bocor = [x for x in c.kod if dd.kod_dalam(teks, x)]
    audit = dd.audit_eksport(c.db, c.org, c.t["mula"])
    teks_audit = "\n".join(f"{sasaran} {butiran or ''}" for sasaran, butiran in audit)
    bocor_audit = [x for x in c.kod if dd.kod_dalam(teks_audit, x)]
    kunci_kod = [key for _, butiran in audit for key in (json.loads(butiran) if butiran else {}) if "kod" in key.lower()]
    c.s.rekod(f"(g) {c.label} tiada kod kod_tetingkap sesi e2e dalam tiga fail atau baris audit; tiada kunci 'kod' dalam audit",
              len(c.kod) >= 1 and not bocor and not bocor_audit and not kunci_kod,
              {"bil_kod_diuji": len(c.kod), "dalam_fail": len(bocor), "dalam_audit": len(bocor_audit), "baris_audit": len(audit),
               "kunci_kod": kunci_kod})


# (i) a week far in the past: no sesi, so no link, only disabled text.
def semak_kosong(c: NS, pg) -> None:
    jauh = c.hari - timedelta(days=3 * 365)
    for _ in range(60):
        _, dj, hj = julat_minggu(c.zon, c.mula_minggu, jauh)
        if bil_sesi_dalam(c.db, c.org, dj, hj) == 0:
            break
        jauh -= timedelta(days=7)
    pg.goto(f"{c.url}/{c.lang}/o/{c.slug}/laporan?tempoh=minggu&tarikh={jauh.isoformat()}", wait_until="networkidle", timeout=120_000)
    pg.wait_for_selector("[data-eksport]", timeout=TAMAT)
    g = pg.evaluate(MATI_JS)
    ok = (bil_sesi_dalam(c.db, c.org, dj, hj) == 0 and g["keadaan"] == "mati" and g["pautan"] == 0
          and [x["k"] for x in g["mati"]] == list(KUNCI) and all(x["aria"] == "true" and x["href"] is None for x in g["mati"])
          and c.k["kosongSebab"] in g["teks"] and g["sw"] <= g["cw"])
    c.s.rekod(f"(i) {c.label} minggu lampau tanpa sesi ({jauh.isoformat()}): tiada pautan muat turun, tiga kawalan aria-disabled "
              "dengan sebab, tiada limpahan", ok,
              {"keadaan": g["keadaan"], "pautan": g["pautan"], "mati": g["mati"], "sebab_ada": c.k["kosongSebab"] in g["teks"],
               "sw_cw": [g["sw"], g["cw"]]})

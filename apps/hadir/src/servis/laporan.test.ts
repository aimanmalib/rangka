// The attendance report service (R13, R10, R4, R1): who may read it, the local-midnight cut, open sesi shown but not final,
// extras apart, the limit, and that it reads without writing and never returns a kod. Fixtures only; no default is asserted.

import { tetapanLalai } from "@rangka/teras";
import { RalatAkses } from "@rangka/teras/pelayan";
import { tulisTetapanOrg } from "@rangka/teras/ujian";
import { beforeEach, describe, expect, it } from "vitest";
import { kehadiran } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { bacaBaris, KOD_UJIAN, MINIT, masukKod, salinanOrg } from "../ujian/bantuSesi";
import { type DuaOrganisasi, masukkanSesi, type OrganisasiContoh, sediakanDuaOrganisasi } from "../ujian/fixture";
import { type LaporanHadir, lihatLaporanHadir, type ParamLaporanHadir } from "./laporan";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

const KL = "Asia/Kuala_Lumpur";
const NY = "America/New_York";
const PANJANG = 30;
const HAD = 50;
/** Monday 2030-01-07 … Sunday 2030-01-13; `tarikh` below is the Tuesday. */
const MINGGU = { dari: "2030-01-07", hingga: "2030-01-13" };
const SELASA_PAGI = Date.UTC(2030, 0, 8, 1); // 09:00 in Kuala Lumpur
const KEMUDIAN = Date.UTC(2031, 0, 1);

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
  await tetapan(d.a, KL);
  await tetapan(d.b, KL);
});

function tetapan(org: OrganisasiContoh, zonMasa: string) {
  return tulisTetapanOrg(db, org.id, { ...tetapanLalai, zonMasa });
}

function lihat(ganti: Partial<ParamLaporanHadir> = {}, org = d.a, aktorId = org.pentadbir) {
  return lihatLaporanHadir(db, {
    organisasiId: org.id,
    aktorId,
    jenis: "minggu",
    tarikh: "2030-01-08",
    sekarang: KEMUDIAN,
    mulaMinggu: 1,
    hadSesi: HAD,
    ...ganti,
  });
}

async function berjaya(ganti: Partial<ParamLaporanHadir> = {}, org = d.a): Promise<LaporanHadir> {
  const h = await lihat(ganti, org);
  if (!h.ok) throw new Error(`expected a report, got ${h.ralat}`);
  return h;
}

/** A sesi closed by hand `PANJANG` minutes after it started, or one stored open. */
function sesi(id: string, org: OrganisasiContoh, mula: number, jangkaan: string[] = [], buka = false) {
  return masukkanSesi(db, {
    id,
    organisasiId: org.id,
    pembukaId: org.staf,
    mula,
    jangkaan,
    panjangMinit: PANJANG,
    ...(buka ? {} : { tamat: mula + PANJANG * MINIT }),
  });
}

async function tanda(org: OrganisasiContoh, sesiId: string, penggunaId: string, status: "hadir" | "lewat" = "hadir") {
  await db.insert(kehadiran).values({
    id: `k-${sesiId}-${penggunaId}`,
    organisasi_id: org.id,
    sesi_id: sesiId,
    pengguna_id: penggunaId,
    status,
    pada: SELASA_PAGI + MINIT,
    dijangka: true,
    manual: false,
    ditanda_oleh: null,
  });
}

describe("lihatLaporanHadir: access (R10)", () => {
  it("lets the pentadbir read the report", async () => {
    await sesi("a1", d.a, SELASA_PAGI, [d.a.pengguna[0], d.a.pengguna[1]]);
    await tanda(d.a, "a1", d.a.pengguna[0]);
    const h = await berjaya();
    expect(h.tempoh).toEqual(MINGGU);
    expect(h.zonMasa).toBe(KL);
    expect(h.sesi).toHaveLength(1);
    expect(h.sesi[0]).toMatchObject({ sesiId: "a1", y: 2, hadir: 1, tidakHadir: 1, peratus: 50, muktamad: true });
    expect(h.sebelum).toEqual({ dari: "2029-12-31", hingga: "2030-01-06" });
    expect(h.selepas).toEqual({ dari: "2030-01-14", hingga: "2030-01-20" });
  });

  it("refuses staf, pengguna, a member of another organisation and a non-member before reading anything", async () => {
    const pelaku = [
      [d.a, d.a.staf],
      [d.a, d.a.pengguna[0]],
      [d.a, d.b.pentadbir],
      [d.a, d.luar],
    ] as const;
    for (const [org, aktorId] of pelaku) {
      await expect(lihat({}, org, aktorId)).rejects.toBeInstanceOf(RalatAkses);
    }
  });

  it("refuses with RalatAkses even for a bad date, so access is checked first", async () => {
    await expect(lihat({ tarikh: "bukan-tarikh" }, d.a, d.a.staf)).rejects.toBeInstanceOf(RalatAkses);
  });
});

describe("lihatLaporanHadir: input and tenancy", () => {
  it.each(["", "2030-02-30", "abc", "1969-12-31"])("answers the date %j with a translated error", async (tarikh) => {
    const h = await lihat({ tarikh });
    expect(h.ok).toBe(false);
    if (!h.ok) expect(h.ralat).toBe("ralat.hadir.tarikhTidakSah");
  });

  it("answers a bad first weekday of a week with the same error", async () => {
    const h = await lihat({ mulaMinggu: 9 });
    expect(h.ok).toBe(false);
  });

  it("never lists another organisation's sesi, marks or people", async () => {
    await sesi("a1", d.a, SELASA_PAGI, [d.a.pengguna[0]]);
    await sesi("b1", d.b, SELASA_PAGI, [d.b.pengguna[0], d.b.pengguna[1]]);
    await tanda(d.b, "b1", d.b.pengguna[0]);
    const h = await berjaya();
    expect(h.sesi.map((s) => s.sesiId)).toEqual(["a1"]);
    expect(h.orang.map((o) => o.penggunaId)).toEqual([d.a.pengguna[0]]);
    expect(h.jumlah.y).toBe(1);
    const hb = await berjaya({}, d.b);
    expect(hb.sesi.map((s) => s.sesiId)).toEqual(["b1"]);
  });
});

describe("lihatLaporanHadir: the local-midnight cut", () => {
  it("in Kuala Lumpur keeps 23:59 local on the last day and 00:00 local on the first day, and drops the neighbours", async () => {
    await sesi("awal-luar", d.a, Date.UTC(2030, 0, 6, 15, 59));
    await sesi("awal-dalam", d.a, Date.UTC(2030, 0, 6, 16, 0));
    await sesi("akhir-dalam", d.a, Date.UTC(2030, 0, 13, 15, 59));
    await sesi("akhir-luar", d.a, Date.UTC(2030, 0, 13, 16, 0));
    const h = await berjaya();
    expect(h.sesi.map((s) => s.sesiId)).toEqual(["awal-dalam", "akhir-dalam"]);
  });

  it("on a 23-hour day (America/New_York, spring forward on 2030-03-10) cuts at the real local midnights", async () => {
    await tetapan(d.a, NY);
    // Week Monday 2030-03-04 … Sunday 2030-03-10. Midnight of the 4th is 05:00 UTC (EST), of the 11th 04:00 UTC (EDT).
    await sesi("awal-luar", d.a, Date.UTC(2030, 2, 4, 4, 59));
    await sesi("awal-dalam", d.a, Date.UTC(2030, 2, 4, 5, 0));
    await sesi("akhir-dalam", d.a, Date.UTC(2030, 2, 11, 3, 59));
    await sesi("akhir-luar", d.a, Date.UTC(2030, 2, 11, 4, 0));
    const h = await berjaya({ tarikh: "2030-03-08" });
    expect(h.tempoh).toEqual({ dari: "2030-03-04", hingga: "2030-03-10" });
    expect(h.zonMasa).toBe(NY);
    expect(h.sesi.map((s) => s.sesiId)).toEqual(["awal-dalam", "akhir-dalam"]);
  });

  it("reads a month and gives the neighbouring periods", async () => {
    const h = await berjaya({ jenis: "bulan", tarikh: "2030-02-15" });
    expect(h.tempoh).toEqual({ dari: "2030-02-01", hingga: "2030-02-28" });
    expect(h.sebelum).toEqual({ dari: "2030-01-01", hingga: "2030-01-31" });
    expect(h.selepas).toEqual({ dari: "2030-03-01", hingga: "2030-03-31" });
  });
});

describe("lihatLaporanHadir: sesi that are not final, extras, the limit", () => {
  it("lists an open sesi as not final and keeps it out of the person percentage", async () => {
    const [p1, p2] = d.a.pengguna;
    await sesi("tutup", d.a, SELASA_PAGI, [p1, p2]);
    await tanda(d.a, "tutup", p1);
    await sesi("buka", d.a, SELASA_PAGI + 60 * MINIT, [p1], true);
    const h = await berjaya({ sekarang: SELASA_PAGI + 70 * MINIT });
    expect(h.sesi.map((s) => [s.sesiId, s.muktamad])).toEqual([
      ["tutup", true],
      ["buka", false],
    ]);
    const o1 = h.orang.find((o) => o.penggunaId === p1);
    expect(o1).toMatchObject({ dijangka: 1, hadirJumlah: 1, peratus: 100, belumMuktamad: 1 });
    expect(h.jumlah).toMatchObject({ y: 2, bilBelumMuktamad: 1, peratus: 50 });
  });

  it("reads an open sesi that is past its end as closed, and leaves its stored status alone", async () => {
    await sesi("lama", d.a, SELASA_PAGI, [d.a.pengguna[0]], true);
    const h = await berjaya({ sekarang: SELASA_PAGI + PANJANG * MINIT });
    expect(h.sesi[0]).toMatchObject({ muktamad: true, tidakHadir: 1 });
    const baris = await bacaBaris(db, "lama");
    expect(baris.status).toBe("dibuka");
    expect(baris.tamat).toBeNull();
  });

  it("counts extras apart from x, y and every percentage", async () => {
    const [p1] = d.a.pengguna;
    await sesi("a1", d.a, SELASA_PAGI, [p1]);
    await tanda(d.a, "a1", p1);
    await tanda(d.a, "a1", d.a.staf);
    await tanda(d.a, "a1", d.a.pentadbir, "lewat");
    const h = await berjaya();
    expect(h.sesi[0]).toMatchObject({ y: 1, hadir: 1, lewat: 0, tambahan: 2, peratus: 100 });
    expect(h.orang.map((o) => o.penggunaId)).toEqual([p1]);
    expect(h.jumlah).toMatchObject({ y: 1, tambahan: 2, peratus: 100 });
  });

  it("gives a person expected only in an open sesi no percentage", async () => {
    await sesi("buka", d.a, SELASA_PAGI, [d.a.pengguna[0]], true);
    const h = await berjaya({ sekarang: SELASA_PAGI + MINIT });
    expect(h.orang).toHaveLength(1);
    expect(h.orang[0]).toMatchObject({ dijangka: 0, peratus: null, belumMuktamad: 1 });
  });

  it("sets dipotong when more than hadSesi sesi started in the period and keeps the earliest", async () => {
    await sesi("s1", d.a, SELASA_PAGI, []);
    await sesi("s2", d.a, SELASA_PAGI + 60 * MINIT, []);
    await sesi("s3", d.a, SELASA_PAGI + 120 * MINIT, []);
    const dua = await berjaya({ hadSesi: 2 });
    expect(dua.dipotong).toBe(true);
    expect(dua.sesi.map((s) => s.sesiId)).toEqual(["s1", "s2"]);
    const tiga = await berjaya({ hadSesi: 3 });
    expect(tiga.dipotong).toBe(false);
    expect(tiga.sesi).toHaveLength(3);
  });

  it("sorts people by name, then id", async () => {
    // Names are "Pengguna <id>" (fixture), so the order follows the ids.
    await sesi("a1", d.a, SELASA_PAGI, [d.a.staf, d.a.pengguna[1], d.a.pentadbir, d.a.pengguna[0]]);
    const h = await berjaya();
    const nama = h.orang.map((o) => o.nama);
    expect(nama).toEqual([...nama].sort((a, b) => a.localeCompare(b)));
    expect(h.orang.every((o) => o.nama !== "")).toBe(true);
  });
});

describe("lihatLaporanHadir: read only, no kod", () => {
  it("changes no row in any table of either organisation, audit included", async () => {
    await sesi("lama", d.a, SELASA_PAGI, [d.a.pengguna[0]], true);
    await sesi("b1", d.b, SELASA_PAGI, [d.b.pengguna[0]], true);
    const rekod = await bacaBaris(db, "lama");
    await masukKod(db, rekod);
    const sebelum = [await salinanOrg(db, d.a.id), await salinanOrg(db, d.b.id)];
    await berjaya({ sekarang: KEMUDIAN });
    await berjaya({ sekarang: KEMUDIAN }, d.b);
    expect([await salinanOrg(db, d.a.id), await salinanOrg(db, d.b.id)]).toEqual(sebelum);
  });

  it("returns no key named kod and never the stored code", async () => {
    const rekod = await sesi("a1", d.a, SELASA_PAGI, [d.a.pengguna[0]], true);
    await masukKod(db, rekod);
    await tanda(d.a, "a1", d.a.pengguna[0]);
    const h = await berjaya({ sekarang: KEMUDIAN });
    const kunci: string[] = [];
    const jalan = (n: unknown): void => {
      if (Array.isArray(n)) for (const x of n) jalan(x);
      else if (typeof n === "object" && n !== null) {
        for (const [k, v] of Object.entries(n)) {
          kunci.push(k);
          jalan(v);
        }
      }
    };
    jalan(h);
    expect(kunci.length).toBeGreaterThan(0);
    expect(kunci.filter((k) => k.toLowerCase().includes("kod"))).toEqual([]);
    expect(JSON.stringify(h)).not.toContain(KOD_UJIAN);
  });
});

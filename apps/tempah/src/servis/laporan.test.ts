// laporanPenggunaan (R13): access, organisation isolation, status filter, which sumber are listed, totals.
// The opening hours, "now" and the users come from the shared test base (`dasarTempahan.ts`), not from the defaults file.

import { RalatAkses } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { ISNIN, jam, type Konteks, SEKARANG, SELASA, sediakanDasar, waktuKerja } from "../ujian/dasarTempahan";
import { type Laporan, laporanPenggunaan } from "./laporan";
import { kemaskiniSumber } from "./sumber";
import { buatTempahan, ubahStatus } from "./tempahan";

const ISNIN_DEPAN = "2030-01-14";
const mulaMinggu = 1;

let db: Konteks["db"];
let a: Konteks["a"];
let b: Konteks["b"];
let buatOk: Konteks["buatOk"];

beforeEach(async () => {
  ({ db, a, b, buatOk } = await sediakanDasar());
});

/** Minutes the organisation is open in the week of `ISNIN`, from the fixture hours. */
const minitMinggu = Object.values(waktuKerja).reduce((n, h) => {
  if (h === null) return n;
  const [bj = 0, bm = 0] = h.buka.split(":").map(Number);
  const [tj = 0, tm = 0] = h.tutup.split(":").map(Number);
  return n + (tj * 60 + tm) - (bj * 60 + bm);
}, 0);

const ubah = (id: string, ke: "diluluskan" | "ditolak" | "dibatalkan") =>
  ubahStatus(db, { organisasiId: a.organisasiId, aktorId: a.pentadbirId, id, ke, sekarang: SEKARANG });

async function lulus(ganti: Parameters<Konteks["buatOk"]>[0] = {}): Promise<string> {
  const t = await buatOk(ganti);
  const hasil = await ubah(t.id, "diluluskan");
  if (!hasil.ok) throw new Error(hasil.ralat);
  return t.id;
}

async function ambil(ganti: Partial<Parameters<typeof laporanPenggunaan>[1]> = {}): Promise<{ ok: true } & Laporan> {
  const hasil = await laporanPenggunaan(db, {
    organisasiId: a.organisasiId,
    aktorId: a.pentadbirId,
    jenis: "minggu",
    tarikh: ISNIN,
    mulaMinggu,
    ...ganti,
  });
  if (!hasil.ok) throw new Error(hasil.ralat);
  return hasil;
}

describe("laporanPenggunaan", () => {
  it("gives each sumber its count, minutes and percentage, and a total row", async () => {
    const [s0 = "", s1 = ""] = a.sumberIds;
    await lulus({ sumberId: s0, mulaSlot: jam(10), tamatSlot: jam(11) });
    await lulus({ sumberId: s1, tarikh: SELASA, mulaSlot: jam(9), tamatSlot: jam(11) });
    await lulus({ sumberId: s1, tarikh: SELASA, mulaSlot: jam(14), tamatSlot: jam(15) });

    const r = await ambil();
    expect(r.tempoh).toEqual({ dari: ISNIN, hingga: "2030-01-13" });
    const ikutId = new Map(r.baris.map((x) => [x.sumberId, x]));
    expect(ikutId.get(s0)).toMatchObject({ bil: 1, minitDitempah: 60, minitTersedia: minitMinggu });
    expect(ikutId.get(s1)).toMatchObject({ bil: 2, minitDitempah: 180, minitTersedia: minitMinggu });
    expect(ikutId.get(s0)?.peratus).toBe(Math.round((60 / minitMinggu) * 1000) / 10);
    expect(r.jumlah).toEqual({
      bil: 3,
      minitDitempah: 240,
      minitTersedia: 2 * minitMinggu,
      peratus: Math.round((240 / (2 * minitMinggu)) * 1000) / 10,
    });
  });

  it("returns the sumber with both names and the type, in the order of the sumber list", async () => {
    const r = await ambil();
    expect(r.baris.map((x) => x.nama_ms)).toEqual([...r.baris.map((x) => x.nama_ms)].sort());
    expect(r.baris[0]).toMatchObject({
      nama_ms: `Sumber ${a.sumberIds[0]}`,
      nama_en: `Resource ${a.sumberIds[0]}`,
      aktif: true,
    });
    expect(r.baris[0]?.jenis).toBe(a.tetapan.jenisSumber[0]?.kunci);
  });

  it("counts only approved tempahan", async () => {
    await buatOk({ mulaSlot: jam(8), tamatSlot: jam(9) }); // menunggu
    const tolak = await buatOk({ mulaSlot: jam(9), tamatSlot: jam(10) });
    await ubah(tolak.id, "ditolak");
    const batal = await buatOk({ mulaSlot: jam(10), tamatSlot: jam(11) });
    await ubah(batal.id, "dibatalkan");
    await lulus({ mulaSlot: jam(11), tamatSlot: jam(12) });

    const r = await ambil();
    expect(r.jumlah).toMatchObject({ bil: 1, minitDitempah: 60 });
  });

  it("counts a tempahan only in the period that holds it", async () => {
    await lulus({ tarikh: ISNIN });
    await lulus({ tarikh: ISNIN_DEPAN });
    expect((await ambil()).jumlah.bil).toBe(1);
    expect((await ambil({ tarikh: ISNIN_DEPAN })).jumlah.bil).toBe(1);
    expect((await ambil({ jenis: "bulan", tarikh: ISNIN })).jumlah.bil).toBe(2);
    expect((await ambil({ jenis: "bulan", tarikh: ISNIN })).tempoh).toEqual({
      dari: "2030-01-01",
      hingga: "2030-01-31",
    });
  });

  it("never counts or lists another organisation's tempahan or sumber", async () => {
    const lainSumber = b.sumberIds[0] ?? "";
    const dalamB = await buatTempahan(db, {
      organisasiId: b.organisasiId,
      aktorId: b.stafId,
      sumberId: lainSumber,
      tarikh: ISNIN,
      mulaSlot: jam(10),
      tamatSlot: jam(12),
      sekarang: SEKARANG,
    });
    if (!dalamB.ok) throw new Error(dalamB.ralat);
    await ubahStatus(db, {
      organisasiId: b.organisasiId,
      aktorId: b.pentadbirId,
      id: dalamB.tempahan.id,
      ke: "diluluskan",
      sekarang: SEKARANG,
    });

    const r = await ambil();
    expect(r.jumlah).toMatchObject({ bil: 0, minitDitempah: 0 });
    expect(r.baris.map((x) => x.sumberId).sort()).toEqual([...a.sumberIds].sort());
    expect(r.baris.some((x) => x.sumberId === lainSumber)).toBe(false);

    const rB = await laporanPenggunaan(db, {
      organisasiId: b.organisasiId,
      aktorId: b.pentadbirId,
      jenis: "minggu",
      tarikh: ISNIN,
      mulaMinggu,
    });
    expect(rB.ok && rB.jumlah).toMatchObject({ bil: 1, minitDitempah: 120 });
  });

  it("lists an inactive sumber only when it has an approved tempahan in the period", async () => {
    const [s0 = "", s1 = ""] = a.sumberIds;
    await lulus({ sumberId: s1 });
    const nyahaktif = (id: string) =>
      kemaskiniSumber(db, { organisasiId: a.organisasiId, aktorId: a.pentadbirId, id, aktif: false });
    await nyahaktif(s0);
    await nyahaktif(s1);

    const r = await ambil();
    expect(r.baris.map((x) => [x.sumberId, x.aktif])).toEqual([[s1, false]]);
    expect(r.jumlah.bil).toBe(1);

    const lain = await ambil({ tarikh: ISNIN_DEPAN });
    expect(lain.baris).toEqual([]);
    expect(lain.jumlah).toEqual({ bil: 0, minitDitempah: 0, minitTersedia: 0, peratus: null });
  });

  it("refuses staf, pengguna and a member of another organisation with RalatAkses", async () => {
    for (const aktorId of [a.stafId, a.penggunaId, b.pentadbirId, "tiada-pengguna"]) {
      await expect(
        laporanPenggunaan(db, { organisasiId: a.organisasiId, aktorId, jenis: "minggu", tarikh: ISNIN, mulaMinggu }),
      ).rejects.toBeInstanceOf(RalatAkses);
    }
  });

  it("returns a translated error key for a date that is not real, and for a bad first weekday", async () => {
    const pentadbir = { organisasiId: a.organisasiId, aktorId: a.pentadbirId, jenis: "minggu" as const };
    for (const tarikh of ["2030-02-30", "abc", ""]) {
      expect(await laporanPenggunaan(db, { ...pentadbir, tarikh, mulaMinggu })).toEqual({
        ok: false,
        ralat: "ralat.tempah.tarikhTidakSah",
      });
    }
    expect(await laporanPenggunaan(db, { ...pentadbir, tarikh: ISNIN, mulaMinggu: 0 })).toEqual({
      ok: false,
      ralat: "ralat.tempah.tarikhTidakSah",
    });
  });
});

import { RalatAkses } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianHadir } from "../db/ujian";
import { acakTetap, daftar, KOD_ACAK, PANJANG_SESI } from "../ujian/bantuDaftar";
import { HARI_MS, HARI_TANDA, namakan, sesiManual, stafLain, tanda } from "../ujian/bantuManual";
import { orangBaru } from "../ujian/bantuProperti";
import { bacaBaris, MINIT, salinanOrg, T } from "../ujian/bantuSesi";
import { type DuaOrganisasi, masukkanSesi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { type SenaraiKehadiran, senaraiKehadiran } from "./kehadiran";

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let d: DuaOrganisasi;

beforeEach(async () => {
  db = await dbUjianHadir();
  d = await sediakanDuaOrganisasi(db);
});

const SEKARANG = T + 10 * MINIT;

async function lihat(aktorId: string, sekarang = SEKARANG, sesiId = "s1", org = d.a): Promise<SenaraiKehadiran> {
  const hasil = await senaraiKehadiran(db, { organisasiId: org.id, aktorId, sesiId, sekarang });
  if (!hasil.ok) throw new Error(`senaraiKehadiran: ${hasil.ralat}`);
  return hasil;
}

describe("senaraiKehadiran: permission and scope", () => {
  it("refuses a pengguna and a non-member before reading the sesi (unknown id is RalatAkses)", async () => {
    for (const aktorId of [d.a.pengguna[0], d.luar]) {
      await expect(
        senaraiKehadiran(db, { organisasiId: d.a.id, aktorId, sesiId: "tiada", sekarang: SEKARANG }),
      ).rejects.toBeInstanceOf(RalatAkses);
    }
  });

  it("answers tidakDijumpai for an unknown sesi and for a sesi of another organisation", async () => {
    await masukkanSesi(db, { id: "sb", organisasiId: d.b.id, pembukaId: d.b.staf, mula: T });
    for (const sesiId of ["tiada", "sb"]) {
      const hasil = await senaraiKehadiran(db, { organisasiId: d.a.id, aktorId: d.a.staf, sesiId, sekarang: SEKARANG });
      expect(hasil).toEqual({ ok: false, ralat: "ralat.hadir.tidakDijumpai" });
    }
  });

  it("is read only: it does not close an expired sesi, and reports it closed", async () => {
    await sesiManual(db, d.a);
    const lepas = T + PANJANG_SESI * MINIT + MINIT;
    const sebelum = await salinanOrg(db, d.a.id);
    const hasil = await lihat(d.a.staf, lepas);
    expect(hasil.sesi.keadaan).toEqual({ jenis: "ditutup", sebab: "tamat" });
    expect(await salinanOrg(db, d.a.id)).toBe(sebelum);
    expect((await bacaBaris(db, "s1")).status).toBe("dibuka");
  });
});

describe("senaraiKehadiran: the list", () => {
  it("sorts by name, shows extras apart sorted by time, counts x / y / extras, and names the marker", async () => {
    const [u1, u2, u3] = ["u1", "u2", "u3"] as const;
    const [x1, x2] = ["x1", "x2"] as const;
    for (const id of [u1, u2, u3, x1, x2]) await orangBaru(db, d.a.id, id);
    await namakan(db, u1, "Chong");
    await namakan(db, u2, "Ali");
    await namakan(db, u3, "Bakar");
    await namakan(db, x1, "Zaid");
    await namakan(db, x2, "Aminah");
    await namakan(db, d.a.staf, "Cikgu Rosli");
    await sesiManual(db, d.a, { jangkaan: [u1, u2, u3] });

    await daftar(db, d.a, { aktorId: u1, kod: KOD_ACAK, sekarang: T + MINIT, acak: acakTetap });
    await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: u2, sekarang: T + 2 * MINIT });
    await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: x2, sekarang: T + 3 * MINIT });
    await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: x1, sekarang: T + 4 * MINIT });

    const s = await lihat(d.a.staf);
    expect(s.dijangka.map((b) => b.nama)).toEqual(["Ali", "Bakar", "Chong"]);
    expect(s.dijangka).toEqual([
      { id: u2, nama: "Ali", status: "hadir", pada: T + 2 * MINIT, manual: true, ditandaOlehNama: "Cikgu Rosli" },
      { id: u3, nama: "Bakar", status: "tidakHadir", pada: null, manual: false, ditandaOlehNama: null },
      { id: u1, nama: "Chong", status: "hadir", pada: T + MINIT, manual: false, ditandaOlehNama: null },
    ]);
    // Extras are ordered by check-in time (Aminah came first), not by name.
    expect(s.tambahan).toEqual([
      { id: x2, nama: "Aminah", status: "hadir", pada: T + 3 * MINIT, manual: true, ditandaOlehNama: "Cikgu Rosli" },
      { id: x1, nama: "Zaid", status: "hadir", pada: T + 4 * MINIT, manual: true, ditandaOlehNama: "Cikgu Rosli" },
    ]);
    expect(s.kiraan).toEqual({ hadir: 2, dijangka: 3, tambahan: 2 });
    expect(s.sesi).toMatchObject({ id: "s1", keadaan: { jenis: "dibuka" } });
  });

  it("reads an empty expected list as 0 / 0", async () => {
    await sesiManual(db, d.a, { jangkaan: [] });
    const kosong = await lihat(d.a.staf);
    expect(kosong.dijangka).toEqual([]);
    expect(kosong.kiraan).toEqual({ hadir: 0, dijangka: 0, tambahan: 0 });
  });

  it("holds no kod, even after a code window exists", async () => {
    await sesiManual(db, d.a);
    await daftar(db, d.a, { aktorId: d.a.pengguna[0], kod: KOD_ACAK, sekarang: T + 1000, acak: acakTetap });
    expect(JSON.stringify(await lihat(d.a.staf))).not.toContain(KOD_ACAK);
  });

  it("never lists people of another organisation", async () => {
    await sesiManual(db, d.a);
    const s = await lihat(d.a.pentadbir);
    const ids = new Set([...s.dijangka, ...s.tambahan, ...s.calon].map((b) => b.id));
    for (const id of [d.b.staf, d.b.pentadbir, ...d.b.pengguna, d.luar]) expect(ids.has(id)).toBe(false);
  });
});

describe("senaraiKehadiran: what the page may offer", () => {
  it("gives the opener tutup, tanda and paparKod, and lists the candidates for an extra", async () => {
    const [u1] = d.a.pengguna;
    await sesiManual(db, d.a, { jangkaan: [u1] });
    await tanda(db, d.a, { aktorId: d.a.staf, penggunaId: d.a.pengguna[1], sekarang: T + MINIT });
    const s = await lihat(d.a.staf);
    expect(s).toMatchObject({ bolehTutup: true, bolehTanda: true, bolehPaparKod: true });
    // Not expected and not marked: the pentadbir and the staf; the extra already marked is left out.
    expect(s.calon.map((c) => c.id).sort()).toEqual([d.a.pentadbir, d.a.staf].sort());
    expect(s.calon.every((c) => typeof c.nama === "string" && c.nama.length > 0)).toBe(true);
  });

  it("gives a pentadbir everything on a sesi of a staf", async () => {
    await sesiManual(db, d.a);
    expect(await lihat(d.a.pentadbir)).toMatchObject({ bolehTutup: true, bolehTanda: true, bolehPaparKod: true });
  });

  it("gives another staf the list but no controls and no candidates", async () => {
    await sesiManual(db, d.a);
    const lain = await stafLain(db, d);
    const s = await lihat(lain);
    expect(s).toMatchObject({ bolehTutup: false, bolehTanda: false, bolehPaparKod: false, calon: [] });
    expect(s.dijangka).toHaveLength(1);
  });

  it("after a manual close: tanda stays inside the window only, tutup is off, candidates follow tanda", async () => {
    const tamat = T + 20 * MINIT;
    await sesiManual(db, d.a, { tamat });
    const dalam = await lihat(d.a.staf, tamat + HARI_TANDA * HARI_MS);
    expect(dalam).toMatchObject({ bolehTutup: false, bolehTanda: true, bolehPaparKod: true });
    expect(dalam.calon.length).toBeGreaterThan(0);
    const luar = await lihat(d.a.staf, tamat + HARI_TANDA * HARI_MS + 1);
    expect(luar).toMatchObject({ bolehTutup: false, bolehTanda: false, calon: [] });
  });

  it("offers no tanda before the sesi starts, and no tutup (it is not open in effect)", async () => {
    await sesiManual(db, d.a, { mula: T + 5 * HARI_MS });
    const s = await lihat(d.a.staf, T);
    expect(s).toMatchObject({ bolehTutup: false, bolehTanda: false, calon: [] });
    expect(s.sesi.keadaan).toEqual({ jenis: "ditutup", sebab: "belumMula" });
  });
});

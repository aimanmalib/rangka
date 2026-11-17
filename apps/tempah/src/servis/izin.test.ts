// R10 at the service layer: every entry point refuses a role the matrix does not allow with `RalatAkses`, and writes nothing.
// Also the booker's name in `senaraiTempahanHari`: present for pentadbir and staf, the key absent for pengguna.
// Fixtures from `ujian/`; no default setting or seed value is asserted.

import { RalatAkses } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { tempahan } from "../db/skema";
import { ISNIN, jam, type Konteks, SEKARANG, sediakanDasar } from "../ujian/dasarTempahan";
import { barisAudit } from "../ujian/servis";
import { ciptaSumber, kemaskiniSumber, senaraiSumber } from "./sumber";
import { buatTempahan, senaraiTempahanHari, senaraiTempahanSaya, ubahStatus } from "./tempahan";
import { bacaTetapanTempah, simpanTetapanTempah } from "./tetapan";

let db: Konteks["db"];
let a: Konteks["a"];
let b: Konteks["b"];
let sumberA: string;
let param: Konteks["param"];
let buatOk: Konteks["buatOk"];

beforeEach(async () => {
  ({ db, a, b, sumberA, param, buatOk } = await sediakanDasar());
});

/** Everything a refused call could have changed in organisation A: tempahan rows, sumber, settings, audit. */
async function jejak() {
  return {
    tempahan: await db.select().from(tempahan).where(eq(tempahan.organisasi_id, a.organisasiId)),
    sumber: await senaraiSumber(db, { organisasiId: a.organisasiId, termasukTidakAktif: true }),
    tetapan: await bacaTetapanTempah(db, a.organisasiId),
    audit: await barisAudit(db, a.organisasiId),
  };
}

/** Actors that must be refused for an action only a pentadbir may do: staf, pengguna, a member of B, an unknown id. */
function bukanPentadbir() {
  return [a.stafId, a.penggunaId, b.pentadbirId, "tidak-wujud"];
}

describe("write entry points refuse a role the matrix does not allow", () => {
  it("buatTempahan: pengguna and non-members, nothing written", async () => {
    const sebelum = await jejak();
    for (const aktorId of [a.penggunaId, b.pentadbirId, b.stafId, "tidak-wujud"]) {
      await expect(buatTempahan(db, param({ aktorId }))).rejects.toBeInstanceOf(RalatAkses);
    }
    expect(await jejak()).toEqual(sebelum);
  });

  it("buatTempahan: staf and pentadbir may", async () => {
    expect((await buatTempahan(db, param({ aktorId: a.stafId }))).ok).toBe(true);
    expect((await buatTempahan(db, param({ aktorId: a.pentadbirId, mulaSlot: jam(12), tamatSlot: jam(13) }))).ok).toBe(
      true,
    );
  });

  it("ciptaSumber, kemaskiniSumber and simpanTetapanTempah: pentadbir only, nothing written", async () => {
    const sebelum = await jejak();
    const jenis = a.tetapan.jenisSumber[0]?.kunci ?? "";
    for (const aktorId of bukanPentadbir()) {
      await expect(
        ciptaSumber(db, { organisasiId: a.organisasiId, aktorId, namaMs: "X", namaEn: "X", jenis }),
      ).rejects.toBeInstanceOf(RalatAkses);
      await expect(
        kemaskiniSumber(db, { organisasiId: a.organisasiId, aktorId, id: sumberA, aktif: false }),
      ).rejects.toBeInstanceOf(RalatAkses);
      await expect(
        simpanTetapanTempah(db, {
          organisasiId: a.organisasiId,
          aktorId,
          data: { ...a.tetapan, hariKeHadapan: a.tetapan.hariKeHadapan + 1 },
        }),
      ).rejects.toBeInstanceOf(RalatAkses);
    }
    expect(await jejak()).toEqual(sebelum);
  });

  it("ciptaSumber, kemaskiniSumber and simpanTetapanTempah: pentadbir may", async () => {
    const jenis = a.tetapan.jenisSumber[0]?.kunci ?? "";
    const baru = await ciptaSumber(db, {
      organisasiId: a.organisasiId,
      aktorId: a.pentadbirId,
      namaMs: "X",
      namaEn: "X",
      jenis,
    });
    expect(baru.ok).toBe(true);
    const ubah = await kemaskiniSumber(db, {
      organisasiId: a.organisasiId,
      aktorId: a.pentadbirId,
      id: sumberA,
      namaMs: "Nama baharu",
    });
    expect(ubah.ok).toBe(true);
    const simpan = await simpanTetapanTempah(db, {
      organisasiId: a.organisasiId,
      aktorId: a.pentadbirId,
      data: { ...a.tetapan, hariKeHadapan: a.tetapan.hariKeHadapan + 1 },
    });
    expect(simpan.ok).toBe(true);
  });
});

describe("ubahStatus by role", () => {
  const ubah = (aktorId: string, id: string, ke: "diluluskan" | "ditolak" | "dibatalkan") =>
    ubahStatus(db, { organisasiId: a.organisasiId, aktorId, id, ke, sekarang: SEKARANG });

  it("pengguna and non-members get RalatAkses for every status, nothing written", async () => {
    const t = await buatOk();
    const sebelum = await jejak();
    for (const aktorId of [a.penggunaId, b.pentadbirId, "tidak-wujud"]) {
      for (const ke of ["diluluskan", "ditolak", "dibatalkan"] as const) {
        await expect(ubah(aktorId, t.id, ke)).rejects.toBeInstanceOf(RalatAkses);
      }
    }
    expect(await jejak()).toEqual(sebelum);
  });

  it("staf cannot approve or reject, even their own tempahan", async () => {
    const t = await buatOk({ aktorId: a.stafId });
    const sebelum = await jejak();
    await expect(ubah(a.stafId, t.id, "diluluskan")).rejects.toBeInstanceOf(RalatAkses);
    await expect(ubah(a.stafId, t.id, "ditolak")).rejects.toBeInstanceOf(RalatAkses);
    expect(await jejak()).toEqual(sebelum);
  });

  it("staf cannot cancel someone else's tempahan, but can cancel their own", async () => {
    const orangLain = await buatOk({ aktorId: a.pentadbirId });
    const sendiri = await buatOk({ aktorId: a.stafId, mulaSlot: jam(12), tamatSlot: jam(13) });
    const sebelum = await jejak();
    await expect(ubah(a.stafId, orangLain.id, "dibatalkan")).rejects.toBeInstanceOf(RalatAkses);
    expect(await jejak()).toEqual(sebelum);

    expect(await ubah(a.stafId, sendiri.id, "dibatalkan")).toEqual({
      ok: true,
      daripada: "menunggu",
      kepada: "dibatalkan",
    });
  });

  it("pentadbir can approve, reject and cancel any tempahan", async () => {
    const satu = await buatOk({ aktorId: a.stafId });
    const dua = await buatOk({ aktorId: a.stafId, mulaSlot: jam(12), tamatSlot: jam(13) });
    const tiga = await buatOk({ aktorId: a.stafId, mulaSlot: jam(14), tamatSlot: jam(15) });
    expect((await ubah(a.pentadbirId, satu.id, "diluluskan")).ok).toBe(true);
    expect((await ubah(a.pentadbirId, dua.id, "ditolak")).ok).toBe(true);
    expect((await ubah(a.pentadbirId, tiga.id, "dibatalkan")).ok).toBe(true);
  });

  it("a staf who is not a member of the organisation gets RalatAkses, not tidakDijumpai, for an unknown id", async () => {
    await expect(ubah(b.stafId, "tiada-id", "dibatalkan")).rejects.toBeInstanceOf(RalatAkses);
    await expect(ubah(a.penggunaId, "tiada-id", "dibatalkan")).rejects.toBeInstanceOf(RalatAkses);
  });
});

describe("read entry points with an actor", () => {
  it("refuse a non-member with RalatAkses", async () => {
    for (const aktorId of [b.pentadbirId, "tidak-wujud"]) {
      await expect(
        senaraiTempahanHari(db, { organisasiId: a.organisasiId, aktorId, tarikh: ISNIN }),
      ).rejects.toBeInstanceOf(RalatAkses);
      await expect(senaraiSumber(db, { organisasiId: a.organisasiId, aktorId })).rejects.toBeInstanceOf(RalatAkses);
      await expect(
        senaraiTempahanSaya(db, { organisasiId: a.organisasiId, aktorId, penggunaId: a.stafId }),
      ).rejects.toBeInstanceOf(RalatAkses);
    }
  });

  it("let every member role view the grid data", async () => {
    await buatOk();
    for (const aktorId of [a.pentadbirId, a.stafId, a.penggunaId]) {
      expect((await senaraiTempahanHari(db, { organisasiId: a.organisasiId, aktorId, tarikh: ISNIN })).ok).toBe(true);
      expect(await senaraiSumber(db, { organisasiId: a.organisasiId, aktorId })).not.toHaveLength(0);
      expect(
        await senaraiTempahanSaya(db, { organisasiId: a.organisasiId, aktorId, penggunaId: aktorId }),
      ).toBeInstanceOf(Array);
    }
  });
});

describe("booker name in senaraiTempahanHari", () => {
  const nama = (id: string) => `Pengguna ${id}`; // the fixture's invented display name

  async function baris(aktorId?: string) {
    const h = await senaraiTempahanHari(db, { organisasiId: a.organisasiId, aktorId, tarikh: ISNIN });
    if (!h.ok) throw new Error(h.ralat);
    return h.tempahan;
  }

  it("is present for pentadbir and staf", async () => {
    await buatOk({ aktorId: a.stafId });
    for (const aktorId of [a.pentadbirId, a.stafId]) {
      const [satu] = await baris(aktorId);
      expect(satu?.penempah).toBe(nama(a.stafId));
    }
  });

  it("is absent for pengguna: the key is not there and no booker data is in the row", async () => {
    await buatOk({ aktorId: a.stafId, tajuk: "Kelas" });
    const [satu] = await baris(a.penggunaId);
    expect(satu).toBeDefined();
    expect("penempah" in (satu ?? {})).toBe(false);
    expect(Object.keys(satu ?? {}).sort()).toEqual(["id", "mula", "status", "sumber_id", "tajuk", "tamat"]);
    expect(JSON.stringify(satu)).not.toContain(a.stafId);
    expect(JSON.stringify(satu)).not.toContain(nama(a.stafId));
  });

  it("is absent when no actor is given", async () => {
    await buatOk({ aktorId: a.stafId });
    const [satu] = await baris();
    expect("penempah" in (satu ?? {})).toBe(false);
  });

  it("names each booker on its own row", async () => {
    await buatOk({ aktorId: a.stafId });
    await buatOk({ aktorId: a.pentadbirId, mulaSlot: jam(12), tamatSlot: jam(13) });
    const nilai = (await baris(a.stafId)).map((x) => x.penempah);
    expect(nilai).toEqual([nama(a.stafId), nama(a.pentadbirId)]);
  });
});

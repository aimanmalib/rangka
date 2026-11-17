// senaraiTempahanHari and senaraiTempahanSaya.

import { beforeEach, describe, expect, it } from "vitest";
import { ISNIN, jam, type Konteks, SEKARANG, SELASA, sediakanDasar, tetapanUjian } from "../ujian/dasarTempahan";
import { sediakanOrg, waktuSemuaHari } from "../ujian/servis";
import { buatTempahan, senaraiTempahanHari, senaraiTempahanSaya, ubahStatus } from "./tempahan";

let db: Konteks["db"];
let a: Konteks["a"];
let b: Konteks["b"];
let sumberA: string;
let buatOk: Konteks["buatOk"];

beforeEach(async () => {
  ({ db, a, b, sumberA, buatOk } = await sediakanDasar());
});

const tolak = (id: string, sebab?: string) =>
  ubahStatus(db, {
    organisasiId: a.organisasiId,
    aktorId: a.pentadbirId,
    id,
    ke: "ditolak",
    sebab,
    sekarang: SEKARANG,
  });

describe("senaraiTempahanHari", () => {
  it("lists blocking tempahan of the day in order, without the booker", async () => {
    const petang = await buatOk({ mulaSlot: jam(14), tamatSlot: jam(15), tajuk: "Petang" });
    const pagi = await buatOk({ tajuk: "Pagi" });
    await tolak((await buatOk({ mulaSlot: jam(12), tamatSlot: jam(13) })).id);
    await buatOk({ tarikh: SELASA });

    const hasil = await senaraiTempahanHari(db, { organisasiId: a.organisasiId, tarikh: ISNIN });
    expect(hasil).toEqual({
      ok: true,
      tempahan: [
        { id: pagi.id, sumber_id: sumberA, mula: pagi.mula, tamat: pagi.tamat, tajuk: "Pagi", status: pagi.status },
        {
          id: petang.id,
          sumber_id: sumberA,
          mula: petang.mula,
          tamat: petang.tamat,
          tajuk: "Petang",
          status: petang.status,
        },
      ],
    });
    if (hasil.ok)
      expect(Object.keys(hasil.tempahan[0] ?? {}).sort()).toEqual([
        "id",
        "mula",
        "status",
        "sumber_id",
        "tajuk",
        "tamat",
      ]);
  });

  it("decides the day by the organisation's zone, not by UTC", async () => {
    const kl = await sediakanOrg(db, "org-kl", {
      zon: "Asia/Kuala_Lumpur",
      waktuOperasi: waktuSemuaHari(),
      tetapan: tetapanUjian,
    });
    // 07:00 local on the 8th is 23:00 UTC on the 7th.
    const t = await buatTempahan(db, {
      organisasiId: kl.organisasiId,
      aktorId: kl.stafId,
      sumberId: kl.sumberIds[0] ?? "",
      tarikh: SELASA,
      mulaSlot: jam(7),
      tamatSlot: jam(8),
      sekarang: SEKARANG,
    });
    if (!t.ok) throw new Error(t.ralat);
    const ids = async (tarikh: string) => {
      const h = await senaraiTempahanHari(db, { organisasiId: kl.organisasiId, tarikh });
      return h.ok ? h.tempahan.map((x) => x.id) : ["gagal"];
    };
    expect(await ids(SELASA)).toEqual([t.tempahan.id]);
    expect(await ids(ISNIN)).toEqual([]);
  });

  it("filters by sumber and by type", async () => {
    const dua = a.sumberIds[1] ?? "";
    const satu = await buatOk();
    const lain = await buatOk({ sumberId: dua });
    const ids = async (tambah: { sumberId?: string; jenis?: string }) => {
      const h = await senaraiTempahanHari(db, { organisasiId: a.organisasiId, tarikh: ISNIN, ...tambah });
      return h.ok ? h.tempahan.map((x) => x.id).sort() : ["gagal"];
    };
    expect(await ids({ sumberId: dua })).toEqual([lain.id]);
    expect(await ids({ sumberId: sumberA })).toEqual([satu.id]);
    expect(await ids({ jenis: a.tetapan.jenisSumber[0]?.kunci })).toEqual([satu.id, lain.id].sort());
    expect(await ids({ jenis: "jenis-lain" })).toEqual([]);
  });

  it("never returns another organisation's tempahan, and rejects a bad date", async () => {
    await buatOk();
    expect(await senaraiTempahanHari(db, { organisasiId: b.organisasiId, tarikh: ISNIN })).toEqual({
      ok: true,
      tempahan: [],
    });
    expect(await senaraiTempahanHari(db, { organisasiId: a.organisasiId, tarikh: "2030-13-01" })).toEqual({
      ok: false,
      ralat: "ralat.tempah.tarikhTidakSah",
    });
  });
});

describe("senaraiTempahanSaya", () => {
  it("lists only the user's own tempahan in every status, latest first, with names and the reason", async () => {
    const pertama = await buatOk({ tajuk: "Satu" });
    const kedua = await buatOk({ tarikh: SELASA, tajuk: "Dua" });
    await buatOk({ aktorId: a.pentadbirId, mulaSlot: jam(12), tamatSlot: jam(13) }); // someone else's
    await tolak(pertama.id, "Penuh");

    const hasil = await senaraiTempahanSaya(db, { organisasiId: a.organisasiId, penggunaId: a.stafId });
    expect(hasil.map((x) => x.id)).toEqual([kedua.id, pertama.id]);
    expect(hasil[1]).toMatchObject({
      status: "ditolak",
      sebab_tolak: "Penuh",
      nama_ms: `Sumber ${sumberA}`,
      nama_en: `Resource ${sumberA}`,
    });
    expect(hasil[0]).toMatchObject({ status: "menunggu", sebab_tolak: null });
  });

  it("caps the rows with `had` and is scoped to the organisation", async () => {
    await buatOk();
    await buatOk({ tarikh: SELASA });
    const terhad = await senaraiTempahanSaya(db, { organisasiId: a.organisasiId, penggunaId: a.stafId, had: 1 });
    expect(terhad).toHaveLength(1);
    expect(await senaraiTempahanSaya(db, { organisasiId: b.organisasiId, penggunaId: a.stafId })).toEqual([]);
  });
});

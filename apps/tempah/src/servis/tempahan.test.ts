// buatTempahan: success, access, every limit, overlap. One test per error path.

import { RalatAkses } from "@rangka/teras/pelayan";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { tempahan } from "../db/skema";
import {
  hadHariUjian,
  ISNIN,
  jam,
  type Konteks,
  maksUjian,
  SABTU,
  SEKARANG,
  sediakanDasar,
  slotUjian,
  tetapanUjian,
  utc,
} from "../ujian/dasarTempahan";
import { tulisTetapanTempahMentah } from "../ujian/fixture";
import { barisAudit, bilTempahan, sediakanOrg, waktuSemuaHari } from "../ujian/servis";
import { kemaskiniSumber } from "./sumber";
import { buatTempahan } from "./tempahan";

let db: Konteks["db"];
let a: Konteks["a"];
let b: Konteks["b"];
let sumberA: string;
let param: Konteks["param"];
let buatOk: Konteks["buatOk"];

beforeEach(async () => {
  ({ db, a, b, sumberA, param, buatOk } = await sediakanDasar());
});

async function tiadaPerubahan() {
  expect(await bilTempahan(db, a.organisasiId)).toBe(0);
  expect(await barisAudit(db, a.organisasiId)).toHaveLength(0);
}

/** A `db` whose transactions fail with `ralat`, as if the driver reported it. */
function transaksiGagal(ralat: Error): Konteks["db"] {
  return new Proxy(db, {
    get(sasaran, kunci) {
      if (kunci === "transaction") return async () => Promise.reject(ralat);
      const nilai = Reflect.get(sasaran, kunci, sasaran);
      return typeof nilai === "function" ? nilai.bind(sasaran) : nilai;
    },
  });
}

describe("buatTempahan: success", () => {
  it("stores UTC instants, the booker and the organisation, and starts as menunggu when approval is required", async () => {
    const t = await buatOk({ tajuk: "Mesyuarat", catatan: "Bawa laptop" });
    expect(t).toMatchObject({
      organisasi_id: a.organisasiId,
      sumber_id: sumberA,
      pengguna_id: a.stafId,
      mula: utc(ISNIN, 10),
      tamat: utc(ISNIN, 11),
      tajuk: "Mesyuarat",
      catatan: "Bawa laptop",
      status: "menunggu",
      dicipta_pada: SEKARANG.getTime(),
    });
    expect(await db.select().from(tempahan).where(eq(tempahan.id, t.id))).toEqual([t]);
  });

  it("starts as diluluskan when the settings do not require approval", async () => {
    await tulisTetapanTempahMentah(db, a.organisasiId, { ...tetapanUjian, perluKelulusan: false });
    expect((await buatOk()).status).toBe("diluluskan");
  });

  it("appends one audit entry in the same step", async () => {
    const t = await buatOk();
    const log = await barisAudit(db, a.organisasiId);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ aktor_id: a.stafId, tindakan: "tempahan.cipta", sasaran: `tempahan:${t.id}` });
    expect(log[0]?.butiran).toMatchObject({ sumberId: sumberA, mula: t.mula, tamat: t.tamat, status: "menunggu" });
  });

  it("lets a pentadbir book too, and stores an empty title as no value", async () => {
    const t = await buatOk({ aktorId: a.pentadbirId, tajuk: "   ", catatan: "" });
    expect(t).toMatchObject({ pengguna_id: a.pentadbirId, tajuk: null, catatan: null });
  });

  it("accepts the longest allowed range, a range ending at closing time, and the last allowed day", async () => {
    await buatOk({ mulaSlot: jam(8), tamatSlot: jam(8) + maksUjian });
    await buatOk({ mulaSlot: jam(15), tamatSlot: jam(17) });
    await buatOk({ tarikh: "2030-01-14" });
  });
});

describe("buatTempahan: access and lookup", () => {
  it("refuses pengguna, non-members and members of another organisation with RalatAkses", async () => {
    for (const aktorId of [a.penggunaId, b.stafId, b.pentadbirId, "tidak-wujud"]) {
      await expect(buatTempahan(db, param({ aktorId }))).rejects.toBeInstanceOf(RalatAkses);
    }
    await tiadaPerubahan();
  });

  it("treats a sumber of another organisation, an unknown id and an inactive sumber as not found", async () => {
    const tidakDijumpai = { ok: false, ralat: "ralat.tempah.tidakDijumpai" };
    expect(await buatTempahan(db, param({ sumberId: b.sumberIds[0] ?? "" }))).toEqual(tidakDijumpai);
    expect(await buatTempahan(db, param({ sumberId: "tiada" }))).toEqual(tidakDijumpai);
    await kemaskiniSumber(db, { organisasiId: a.organisasiId, aktorId: a.pentadbirId, id: sumberA, aktif: false });
    expect(await buatTempahan(db, param())).toEqual(tidakDijumpai);
    expect(await bilTempahan(db, a.organisasiId)).toBe(0);
    expect(await bilTempahan(db, b.organisasiId)).toBe(0);
  });
});

describe("buatTempahan: limits (each writes nothing)", () => {
  it.each([
    ["a date that does not exist", { tarikh: "2030-02-31" }],
    ["text instead of a date", { tarikh: "esok" }],
  ])("rejects %s", async (_nama, ganti) => {
    expect(await buatTempahan(db, param(ganti))).toEqual({ ok: false, ralat: "ralat.tempah.tarikhTidakSah" });
    await tiadaPerubahan();
  });

  it("rejects a minute that is not a whole number", async () => {
    const masaTidakSah = { ok: false, ralat: "ralat.tempah.masaTidakSah" };
    expect(await buatTempahan(db, param({ mulaSlot: 600.5 }))).toEqual(masaTidakSah);
    expect(await buatTempahan(db, param({ tamatSlot: Number.NaN }))).toEqual(masaTidakSah);
    await tiadaPerubahan();
  });

  it("rejects a local time that does not exist (spring-forward gap)", async () => {
    const ny = await sediakanOrg(db, "org-ny", {
      zon: "America/New_York",
      waktuOperasi: waktuSemuaHari(),
      tetapan: tetapanUjian,
    });
    const hasil = await buatTempahan(db, {
      organisasiId: ny.organisasiId,
      aktorId: ny.stafId,
      sumberId: ny.sumberIds[0] ?? "",
      tarikh: "2030-03-10",
      mulaSlot: jam(2),
      tamatSlot: jam(3),
      sekarang: new Date(Date.UTC(2030, 2, 1)),
    });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.tempah.masaTidakSah" });
    expect(await bilTempahan(db, ny.organisasiId)).toBe(0);
  });

  describe("a range that crosses a clock change", () => {
    const tetapanNy = (panjangMaksMinit: number) => ({
      ...tetapanUjian,
      panjangMaksMinit,
      hariKeHadapan: 30,
      perluKelulusan: false,
    });
    const minta = async (maks: number, tarikh: string, mulaSlot: number, tamatSlot: number, sekarang: Date) => {
      const ny = await sediakanOrg(db, "org-ny", {
        zon: "America/New_York",
        waktuOperasi: waktuSemuaHari(),
        tetapan: tetapanNy(maks),
      });
      const hasil = await buatTempahan(db, {
        organisasiId: ny.organisasiId,
        aktorId: ny.stafId,
        sumberId: ny.sumberIds[0] ?? "",
        tarikh,
        mulaSlot,
        tamatSlot,
        sekarang,
      });
      return { hasil, bil: await bilTempahan(db, ny.organisasiId) };
    };
    const masaTidakSah = { ok: false, ralat: "ralat.tempah.masaTidakSah" };

    it("rejects 01:30–03:00 on the spring-forward day although the real length is one slot", async () => {
      const { hasil, bil } = await minta(slotUjian, "2030-03-10", jam(1, 30), jam(3), new Date(Date.UTC(2030, 2, 9)));
      expect(hasil).toEqual(masaTidakSah);
      expect(bil).toBe(0);
    });

    it("rejects 00:30–02:00 on the fall-back day", async () => {
      const { hasil, bil } = await minta(180, "2030-11-03", jam(0, 30), jam(2), new Date(Date.UTC(2030, 10, 2)));
      expect(hasil).toEqual(masaTidakSah);
      expect(bil).toBe(0);
    });

    it("accepts 03:00–03:30 on the spring-forward day", async () => {
      const { hasil, bil } = await minta(slotUjian, "2030-03-10", jam(3), jam(3, 30), new Date(Date.UTC(2030, 2, 9)));
      expect(hasil.ok).toBe(true);
      expect(bil).toBe(1);
    });
  });

  it("rejects an end that is not after the start", async () => {
    for (const tamatSlot of [jam(10), jam(9)]) {
      expect(await buatTempahan(db, param({ tamatSlot }))).toEqual({ ok: false, ralat: "ralat.tempah.julatSongsang" });
    }
    await tiadaPerubahan();
  });

  it("rejects a closed day", async () => {
    expect(await buatTempahan(db, param({ tarikh: SABTU }))).toEqual({ ok: false, ralat: "ralat.tempah.hariTutup" });
    await tiadaPerubahan();
  });

  it("rejects a range outside opening hours", async () => {
    for (const ganti of [{ mulaSlot: jam(7, 30) }, { tamatSlot: jam(17, 30) }]) {
      expect(await buatTempahan(db, param(ganti))).toEqual({ ok: false, ralat: "ralat.tempah.luarWaktuOperasi" });
    }
    await tiadaPerubahan();
  });

  it("rejects a start or end that is off a slot boundary", async () => {
    for (const ganti of [{ mulaSlot: jam(10, 10) }, { tamatSlot: jam(11, 20) }]) {
      expect(await buatTempahan(db, param(ganti))).toEqual({ ok: false, ralat: "ralat.tempah.sempadanSlot" });
    }
    await tiadaPerubahan();
  });

  it("rejects a start that has already passed", async () => {
    const hasil = await buatTempahan(db, param({ sekarang: new Date(utc(ISNIN, 10)) }));
    expect(hasil).toEqual({ ok: false, ralat: "ralat.tempah.masaLepas" });
    await tiadaPerubahan();
  });

  it("rejects a date beyond the days-ahead setting and reports the setting", async () => {
    expect(await buatTempahan(db, param({ tarikh: "2030-01-15" }))).toEqual({
      ok: false,
      ralat: "ralat.tempah.hariKeHadapan",
      param: { had: hadHariUjian },
    });
    await tiadaPerubahan();
  });

  it("rejects a range longer than the maximum and reports the setting", async () => {
    const hasil = await buatTempahan(db, param({ mulaSlot: jam(8), tamatSlot: jam(8) + maksUjian + slotUjian }));
    expect(hasil).toEqual({ ok: false, ralat: "ralat.tempah.panjangMaks", param: { had: maksUjian } });
    await tiadaPerubahan();
  });

  it("uses the settings of the organisation it is called for", async () => {
    await tulisTetapanTempahMentah(db, a.organisasiId, { ...tetapanUjian, panjangMaksMinit: slotUjian });
    expect((await buatTempahan(db, param())).ok).toBe(false);
    const hasil = await buatTempahan(db, {
      ...param(),
      organisasiId: b.organisasiId,
      aktorId: b.stafId,
      sumberId: b.sumberIds[0] ?? "",
    });
    expect(hasil.ok).toBe(true);
  });
});

describe("buatTempahan: overlap", () => {
  it("refuses an overlapping range, names the clashing slot and creates nothing", async () => {
    const pertama = await buatOk();
    const hasil = await buatTempahan(
      db,
      param({ aktorId: a.pentadbirId, mulaSlot: jam(10, 30), tamatSlot: jam(11, 30) }),
    );
    expect(hasil).toEqual({
      ok: false,
      ralat: "ralat.tempah.bertindih",
      param: { mula: pertama.mula, tamat: pertama.tamat },
    });
    expect(await bilTempahan(db, a.organisasiId)).toBe(1);
    expect(await barisAudit(db, a.organisasiId)).toHaveLength(1);
  });

  it("does not reveal the booker in the conflict", async () => {
    await buatOk();
    expect(JSON.stringify(await buatTempahan(db, param()))).not.toContain(a.stafId);
  });

  it("refuses a range inside another and one that contains it", async () => {
    // Inside: 10:30–11:00 against a booking of 10:00–12:00.
    await buatOk({ mulaSlot: jam(10), tamatSlot: jam(12) });
    expect(await buatTempahan(db, param({ mulaSlot: jam(10, 30), tamatSlot: jam(11) }))).toMatchObject({
      ok: false,
      ralat: "ralat.tempah.bertindih",
    });
    // Contains: 09:30–11:30 (within the maximum length) against a booking of 10:00–11:00 on the other sumber.
    const lain = a.sumberIds[1] ?? "";
    await buatOk({ sumberId: lain });
    expect(
      await buatTempahan(db, param({ sumberId: lain, mulaSlot: jam(9, 30), tamatSlot: jam(11, 30) })),
    ).toMatchObject({
      ok: false,
      ralat: "ralat.tempah.bertindih",
    });
  });

  it("allows back-to-back ranges, another sumber and another organisation at the same time", async () => {
    await buatOk();
    await buatOk({ mulaSlot: jam(11), tamatSlot: jam(12) });
    await buatOk({ mulaSlot: jam(9), tamatSlot: jam(10) });
    await buatOk({ sumberId: a.sumberIds[1] ?? "" });
    const lain = await buatTempahan(db, {
      ...param(),
      organisasiId: b.organisasiId,
      aktorId: b.stafId,
      sumberId: b.sumberIds[0] ?? "",
    });
    expect(lain.ok).toBe(true);
  });

  it("maps the overlap trigger error to the same conflict result", async () => {
    const pertama = await buatOk();
    const ralat = new Error("Failed query", { cause: new Error("SQLITE_CONSTRAINT: ralat.tempah.bertindih") });
    const hasil = await buatTempahan(transaksiGagal(ralat), param({ aktorId: a.pentadbirId }));
    expect(hasil).toEqual({
      ok: false,
      ralat: "ralat.tempah.bertindih",
      param: { mula: pertama.mula, tamat: pertama.tamat },
    });
  });

  it("maps SQLITE_BUSY to sibuk and rethrows any other database error", async () => {
    const sibuk = Object.assign(new Error("database is locked"), { code: "SQLITE_BUSY" });
    expect(await buatTempahan(transaksiGagal(new Error("wrapped", { cause: sibuk })), param())).toEqual({
      ok: false,
      ralat: "ralat.tempah.sibuk",
    });
    await expect(buatTempahan(transaksiGagal(new Error("disk full")), param())).rejects.toThrow("disk full");
    await tiadaPerubahan();
  });
});

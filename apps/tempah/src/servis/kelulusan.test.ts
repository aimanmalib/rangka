// senaraiKelulusan, bilMenunggu and the status action path (R9, R10). Fixtures from `ujian/`; no default setting is asserted.

import { RalatAkses } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { jam, type Konteks, SEKARANG, SELASA, sediakanDasar } from "../ujian/dasarTempahan";
import { barisAudit } from "../ujian/servis";
import { type ParamUbahDariBorang, ubahStatusDariBorang } from "./statusBorang";
import { bilMenunggu, senaraiKelulusan, senaraiTempahanSaya, ubahStatus } from "./tempahan";

const MASA_HAD = 30_000;
const HAD_SEBAB = 25;
const HAD_BARIS = 50;

let k: Konteks;

beforeEach(async () => {
  k = await sediakanDasar();
});

const lulus = (id: string) =>
  ubahStatus(k.db, {
    organisasiId: k.a.organisasiId,
    aktorId: k.a.pentadbirId,
    id,
    ke: "diluluskan",
    sekarang: SEKARANG,
  });

const param = (aktorId: string, orgId = k.a.organisasiId) => ({
  organisasiId: orgId,
  aktorId,
  sekarang: SEKARANG,
  had: HAD_BARIS,
});

describe("senaraiKelulusan", { timeout: MASA_HAD }, () => {
  it("refuses staf, pengguna and a non-member with RalatAkses, before reading rows", async () => {
    await k.buatOk();
    for (const aktorId of [k.a.stafId, k.a.penggunaId, k.b.pentadbirId, "tidak-wujud"]) {
      await expect(senaraiKelulusan(k.db, param(aktorId))).rejects.toBeInstanceOf(RalatAkses);
      await expect(
        bilMenunggu(k.db, { organisasiId: k.a.organisasiId, aktorId, sekarang: SEKARANG }),
      ).rejects.toBeInstanceOf(RalatAkses);
    }
  });

  it("lists waiting and approved-upcoming rows of this organisation, soonest first, with names", async () => {
    const lewat = await k.buatOk({ mulaSlot: jam(15), tamatSlot: jam(16), tajuk: "Lewat" });
    const awal = await k.buatOk({ mulaSlot: jam(9), tamatSlot: jam(10), tajuk: "Awal" });
    const esok = await k.buatOk({ tarikh: SELASA, tajuk: "Esok" });
    const diluluskan2 = await k.buatOk({ mulaSlot: jam(12), tamatSlot: jam(13) });
    const diluluskan1 = await k.buatOk({ mulaSlot: jam(11), tamatSlot: jam(12) });
    await lulus(diluluskan2.id);
    await lulus(diluluskan1.id);

    const hasil = await senaraiKelulusan(k.db, param(k.a.pentadbirId));
    expect(hasil.menunggu.map((b) => b.id)).toEqual([awal.id, lewat.id, esok.id]);
    expect(hasil.akanDatang.map((b) => b.id)).toEqual([diluluskan1.id, diluluskan2.id]);
    expect(hasil.menunggu[0]).toMatchObject({
      tajuk: "Awal",
      catatan: null,
      penempah: `Pengguna ${k.a.stafId}`,
      nama_ms: `Sumber ${k.sumberA}`,
      nama_en: `Resource ${k.sumberA}`,
      sumber_id: k.sumberA,
    });
    expect(await bilMenunggu(k.db, { ...param(k.a.pentadbirId) })).toBe(3);
  });

  it("leaves out rows that are not waiting or approved, that have started, or that belong to another organisation", async () => {
    const mulaiLagi = await k.buatOk({ mulaSlot: jam(9), tamatSlot: jam(10) });
    const ditolak = await k.buatOk({ mulaSlot: jam(11), tamatSlot: jam(12) });
    const dibatal = await k.buatOk({ mulaSlot: jam(13), tamatSlot: jam(14) });
    const masihAda = await k.buatOk({ mulaSlot: jam(15), tamatSlot: jam(16) });
    const org = (id: string, ke: "ditolak" | "dibatalkan") =>
      ubahStatus(k.db, { organisasiId: k.a.organisasiId, aktorId: k.a.pentadbirId, id, ke, sekarang: SEKARANG });
    await org(ditolak.id, "ditolak");
    await org(dibatal.id, "dibatalkan");
    // Another organisation's waiting row, same times.
    const lain = await k.buatOk({
      organisasiId: k.b.organisasiId,
      aktorId: k.b.stafId,
      sumberId: k.b.sumberIds[0] ?? "",
    });

    // Later "now": the 09:00 row has started, the 15:00 one has not.
    const tengahHari = new Date(mulaiLagi.tamat + 60_000);
    const hasil = await senaraiKelulusan(k.db, { ...param(k.a.pentadbirId), sekarang: tengahHari });
    expect(hasil.menunggu.map((b) => b.id)).toEqual([masihAda.id]);
    expect(hasil.akanDatang).toEqual([]);

    const semua = await senaraiKelulusan(k.db, param(k.a.pentadbirId));
    expect(semua.menunggu.map((b) => b.id)).toEqual([mulaiLagi.id, masihAda.id]);
    expect(semua.menunggu.map((b) => b.id)).not.toContain(lain.id);
  });

  it("caps each list at `had`", async () => {
    await k.buatOk({ mulaSlot: jam(9), tamatSlot: jam(10) });
    await k.buatOk({ mulaSlot: jam(11), tamatSlot: jam(12) });
    const hasil = await senaraiKelulusan(k.db, { ...param(k.a.pentadbirId), had: 1 });
    expect(hasil.menunggu).toHaveLength(1);
  });
});

describe("ubahStatusDariBorang", { timeout: MASA_HAD }, () => {
  const panggil = (aktorId: string, mentah: unknown, ganti: Partial<ParamUbahDariBorang> = {}) =>
    ubahStatusDariBorang(k.db, {
      organisasiId: k.a.organisasiId,
      aktorId,
      mentah,
      panjangSebabMaks: HAD_SEBAB,
      sekarang: SEKARANG,
      ...ganti,
    });

  it("lets staf cancel their own waiting tempahan", async () => {
    const t = await k.buatOk();
    expect(await panggil(k.a.stafId, { id: t.id, ke: "dibatalkan" })).toEqual({ ok: true, status: "dibatalkan" });
    const saya = await senaraiTempahanSaya(k.db, { organisasiId: k.a.organisasiId, penggunaId: k.a.stafId });
    expect(saya[0]).toMatchObject({ id: t.id, status: "dibatalkan" });
  });

  it("gives staf the translated access error for approve, reject and another person's tempahan; nothing changes", async () => {
    const sendiri = await k.buatOk();
    const orangLain = await k.buatOk({ aktorId: k.a.pentadbirId, mulaSlot: jam(12), tamatSlot: jam(13) });
    const audit = (await barisAudit(k.db, k.a.organisasiId)).length;
    for (const [id, ke] of [
      [sendiri.id, "diluluskan"],
      [sendiri.id, "ditolak"],
      [orangLain.id, "dibatalkan"],
    ] as const) {
      expect(await panggil(k.a.stafId, { id, ke })).toEqual({ ok: false, ralat: "ralat.tiadaAkses" });
    }
    expect(await panggil(k.a.penggunaId, { id: sendiri.id, ke: "dibatalkan" })).toEqual({
      ok: false,
      ralat: "ralat.tiadaAkses",
    });
    expect((await barisAudit(k.db, k.a.organisasiId)).length).toBe(audit);
    const saya = await senaraiTempahanSaya(k.db, { organisasiId: k.a.organisasiId, penggunaId: k.a.stafId });
    expect(saya[0]?.status).toBe("menunggu");
  });

  it("lets pentadbir reject with a trimmed reason that the booker then sees", async () => {
    const t = await k.buatOk();
    const hasil = await panggil(k.a.pentadbirId, { id: t.id, ke: "ditolak", sebab: "  Bilik diselenggara  " });
    expect(hasil).toEqual({ ok: true, status: "ditolak" });
    const saya = await senaraiTempahanSaya(k.db, { organisasiId: k.a.organisasiId, penggunaId: k.a.stafId });
    expect(saya[0]).toMatchObject({ status: "ditolak", sebab_tolak: "Bilik diselenggara" });
  });

  it("lets pentadbir approve, and a second approval is an illegal edge", async () => {
    const t = await k.buatOk();
    expect(await panggil(k.a.pentadbirId, { id: t.id, ke: "diluluskan" })).toEqual({ ok: true, status: "diluluskan" });
    expect(await panggil(k.a.pentadbirId, { id: t.id, ke: "diluluskan" })).toEqual({
      ok: false,
      ralat: "ralat.tempah.status.tidakSah",
    });
  });

  it("does not cancel a tempahan that has started", async () => {
    const t = await k.buatOk();
    const sudahMula = new Date(t.mula + 1);
    expect(await panggil(k.a.stafId, { id: t.id, ke: "dibatalkan" }, { sekarang: sudahMula })).toEqual({
      ok: false,
      ralat: "ralat.tempah.batalSudahMula",
    });
    expect(
      (await senaraiTempahanSaya(k.db, { organisasiId: k.a.organisasiId, penggunaId: k.a.stafId }))[0]?.status,
    ).toBe("menunggu");
  });

  it("refuses a bad body before the service runs, and an id of another organisation as not found", async () => {
    const t = await k.buatOk();
    expect(await panggil(k.a.pentadbirId, { id: t.id, ke: "menunggu" })).toMatchObject({
      ralat: "ralat.tempah.status.tidakSah",
    });
    expect(await panggil(k.a.pentadbirId, { id: t.id, ke: "ditolak", sebab: "x".repeat(HAD_SEBAB + 1) })).toEqual({
      ok: false,
      ralat: "ralat.tempah.sebabPanjang",
      param: { had: HAD_SEBAB },
    });
    const lain = await k.buatOk({
      organisasiId: k.b.organisasiId,
      aktorId: k.b.stafId,
      sumberId: k.b.sumberIds[0] ?? "",
    });
    expect(await panggil(k.a.pentadbirId, { id: lain.id, ke: "ditolak" })).toEqual({
      ok: false,
      ralat: "ralat.tempah.tidakDijumpai",
    });
  });
});

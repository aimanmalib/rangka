// What the booking server action does, below the Next layer (R6, R7, R10): input is checked before the service runs,
// a role without `buatTempahan` gets the translated access key, a clash returns the clashing range, and every other
// refusal passes the service's key and limit through. Fixtures from `ujian/`; limits come from the fixture settings.

import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { tempahan } from "../db/skema";
import { ISNIN, jam, type Konteks, SEKARANG, sediakanDasar, utc } from "../ujian/dasarTempahan";
import { barisAudit, bilTempahan } from "../ujian/servis";
import { type ParamTempahDariBorang, tempahDariBorang } from "./tempahanBorang";

const HAD_TAJUK = 30;
const MASA_HAD = 30_000;

let k: Konteks;

beforeEach(async () => {
  k = await sediakanDasar();
});

function panggil(ganti: { aktorId?: string; mentah?: unknown; zon?: string } = {}) {
  const param: ParamTempahDariBorang = {
    organisasiId: k.a.organisasiId,
    aktorId: ganti.aktorId ?? k.a.stafId,
    mentah:
      "mentah" in ganti
        ? ganti.mentah
        : { sumberId: k.sumberA, tarikh: ISNIN, mulaSlot: jam(10), tamatSlot: jam(11), tajuk: "Kelas" },
    panjangTajukMaks: HAD_TAJUK,
    zon: ganti.zon ?? "UTC",
    sekarang: SEKARANG,
  };
  return tempahDariBorang(k.db, param);
}

const badan = (ganti: Record<string, unknown> = {}) => ({
  sumberId: k.sumberA,
  tarikh: ISNIN,
  mulaSlot: jam(10),
  tamatSlot: jam(11),
  ...ganti,
});

describe("tempahDariBorang", { timeout: MASA_HAD }, () => {
  it("books for the signed-in user and reports the status the settings give", async () => {
    const hasil = await panggil({ mentah: badan({ tajuk: "  Kelas 5  " }) });
    expect(hasil).toEqual({ ok: true, status: k.a.tetapan.perluKelulusan ? "menunggu" : "diluluskan" });

    const baris = await k.db.select().from(tempahan).where(eq(tempahan.organisasi_id, k.a.organisasiId));
    expect(baris).toHaveLength(1);
    expect(baris[0]).toMatchObject({ pengguna_id: k.a.stafId, tajuk: "Kelas 5", mula: utc(ISNIN, 10) });
  });

  it("pentadbir may book too", async () => {
    expect((await panggil({ aktorId: k.a.pentadbirId })).ok).toBe(true);
  });

  it("refuses invalid input before the service runs: no row, no audit entry", async () => {
    const audit = (await barisAudit(k.db, k.a.organisasiId)).length;
    const buruk: [unknown, string][] = [
      [null, "ralat.tempah.tidakDijumpai"],
      [badan({ sumberId: "" }), "ralat.tempah.tidakDijumpai"],
      [badan({ tarikh: "2030-02-31" }), "ralat.tempah.tarikhTidakSah"],
      [badan({ mulaSlot: 600.5 }), "ralat.tempah.masaTidakSah"],
      [badan({ tamatSlot: "660" }), "ralat.tempah.masaTidakSah"],
      [badan({ tajuk: "x".repeat(HAD_TAJUK + 1) }), "ralat.tempah.tajukPanjang"],
    ];
    for (const [mentah, kunci] of buruk) {
      expect(await panggil({ mentah })).toMatchObject({ ok: false, ralat: kunci });
    }
    expect(await panggil({ mentah: badan({ tajuk: "x".repeat(HAD_TAJUK + 1) }) })).toMatchObject({
      param: { had: HAD_TAJUK },
    });
    expect(await bilTempahan(k.db, k.a.organisasiId)).toBe(0);
    expect((await barisAudit(k.db, k.a.organisasiId)).length).toBe(audit);
  });

  it("gives a pengguna and a non-member the translated access key and writes nothing", async () => {
    for (const aktorId of [k.a.penggunaId, k.b.pentadbirId, "tidak-wujud"]) {
      expect(await panggil({ aktorId })).toEqual({ ok: false, ralat: "ralat.tiadaAkses" });
    }
    expect(await bilTempahan(k.db, k.a.organisasiId)).toBe(0);
  });

  it("returns the clashing range, in local times and as instants, and no booker data", async () => {
    await k.buatOk({ aktorId: k.a.pentadbirId });
    const hasil = await panggil({ mentah: badan() });
    expect(hasil).toEqual({
      ok: false,
      ralat: "ralat.tempah.bertindih",
      param: { mula: "10:00", tamat: "11:00" },
      bertindih: { mula: utc(ISNIN, 10), tamat: utc(ISNIN, 11) },
    });
    expect(JSON.stringify(hasil)).not.toContain(k.a.pentadbirId);
    expect(await bilTempahan(k.db, k.a.organisasiId)).toBe(1);
  });

  it("writes the clash in the zone it is given", async () => {
    await k.buatOk();
    const hasil = await panggil({ zon: "Asia/Kuala_Lumpur" });
    expect(hasil).toMatchObject({ ok: false, param: { mula: "18:00", tamat: "19:00" } });
  });

  it("a back-to-back request is not a clash", async () => {
    await k.buatOk();
    const hasil = await panggil({ mentah: badan({ mulaSlot: jam(11), tamatSlot: jam(12) }) });
    expect(hasil.ok).toBe(true);
  });

  it("passes the service's key and the limit from settings for a rule it breaks", async () => {
    const lebih = k.a.tetapan.panjangMaksMinit + k.a.tetapan.panjangSlotMinit;
    const hasil = await panggil({ mentah: badan({ tamatSlot: jam(10) + lebih }) });
    expect(hasil).toEqual({
      ok: false,
      ralat: "ralat.tempah.panjangMaks",
      param: { had: k.a.tetapan.panjangMaksMinit },
    });
    expect(await bilTempahan(k.db, k.a.organisasiId)).toBe(0);
  });

  it("treats a sumber of another organisation as not found", async () => {
    const hasil = await panggil({ mentah: badan({ sumberId: k.b.sumberIds[0] }) });
    expect(hasil).toEqual({ ok: false, ralat: "ralat.tempah.tidakDijumpai" });
    expect(await bilTempahan(k.db, k.b.organisasiId)).toBe(0);
  });
});

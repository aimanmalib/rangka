import { RalatAkses, senaraiAudit } from "@rangka/teras/pelayan";
import { buatOrganisasi, buatPenggunaDanAhli } from "@rangka/teras/ujian";
import { beforeEach, describe, expect, it } from "vitest";
import { dbUjianTempah } from "../db/ujian";
import { type TetapanTempah, tetapanTempahLalai } from "../tetapan/skema";
import { tetapanTempahContoh, tulisTetapanTempahMentah } from "../ujian/fixture";
import { bacaTetapanTempah, simpanTetapanTempah } from "./tetapan";

const ORG = "org-a";
const LAIN = "org-b";

type Db = Awaited<ReturnType<typeof dbUjianTempah>>;
let db: Db;

beforeEach(async () => {
  db = await dbUjianTempah();
  await buatOrganisasi(db, ORG);
  await buatOrganisasi(db, LAIN);
  await buatPenggunaDanAhli(db, ORG, "pentadbir-a", "pentadbir");
  await buatPenggunaDanAhli(db, ORG, "staf-a", "staf");
  await buatPenggunaDanAhli(db, ORG, "pengguna-a", "pengguna");
  await buatPenggunaDanAhli(db, LAIN, "pentadbir-b", "pentadbir");
});

/** Settings that differ from the defaults whatever the defaults are. */
function berbeza(): TetapanTempah {
  return tetapanTempahContoh({ hariKeHadapan: tetapanTempahLalai.hariKeHadapan + 1 });
}

describe("bacaTetapanTempah", () => {
  it("returns the defaults when the organisation has no row", async () => {
    expect(await bacaTetapanTempah(db, ORG)).toEqual(tetapanTempahLalai);
  });

  it("returns a copy, so callers cannot change the defaults", async () => {
    const a = await bacaTetapanTempah(db, ORG);
    a.jenisSumber.pop();
    expect(await bacaTetapanTempah(db, ORG)).toEqual(tetapanTempahLalai);
  });

  it("returns the stored settings", async () => {
    const simpan = berbeza();
    await tulisTetapanTempahMentah(db, ORG, simpan);
    expect(await bacaTetapanTempah(db, ORG)).toEqual(simpan);
  });

  it("fills keys missing from a stored row with the defaults", async () => {
    await tulisTetapanTempahMentah(db, ORG, { hariKeHadapan: tetapanTempahLalai.hariKeHadapan + 2 });
    expect(await bacaTetapanTempah(db, ORG)).toEqual({
      ...tetapanTempahLalai,
      hariKeHadapan: tetapanTempahLalai.hariKeHadapan + 2,
    });
  });

  it("falls back to the defaults when the stored object breaks a rule", async () => {
    // Cross-field: the maximum is not a multiple of the slot length.
    await tulisTetapanTempahMentah(db, ORG, {
      ...tetapanTempahLalai,
      panjangSlotMinit: 60,
      panjangMaksMinit: 90,
    });
    expect(await bacaTetapanTempah(db, ORG)).toEqual(tetapanTempahLalai);
  });

  it("reads only the row of the requested organisation", async () => {
    await tulisTetapanTempahMentah(db, LAIN, berbeza());
    expect(await bacaTetapanTempah(db, ORG)).toEqual(tetapanTempahLalai);
  });
});

describe("simpanTetapanTempah", () => {
  it("lets a pentadbir save, persists the value and appends one audit entry", async () => {
    const baharu = berbeza();
    const hasil = await simpanTetapanTempah(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: baharu });

    expect(hasil).toEqual({ ok: true, tetapan: baharu });
    expect(await bacaTetapanTempah(db, ORG)).toEqual(baharu);

    const log = await senaraiAudit(db, ORG, 10);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      organisasi_id: ORG,
      aktor_id: "pentadbir-a",
      tindakan: "tetapan.tempah.simpan",
      sasaran: "tetapan.tempah",
    });
    expect(log[0]?.butiran).toMatchObject({ kunciDiubah: ["hariKeHadapan"] });
  });

  it("records the old and new value of the changed keys", async () => {
    const baharu = berbeza();
    await simpanTetapanTempah(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: baharu });
    const butiran = (await senaraiAudit(db, ORG, 1))[0]?.butiran;
    expect(butiran).toMatchObject({
      daripada: { hariKeHadapan: tetapanTempahLalai.hariKeHadapan },
      kepada: { hariKeHadapan: baharu.hariKeHadapan },
    });
  });

  it("writes no row and no audit entry when nothing changed", async () => {
    const hasil = await simpanTetapanTempah(db, {
      organisasiId: ORG,
      aktorId: "pentadbir-a",
      data: tetapanTempahContoh(),
    });
    expect(hasil.ok).toBe(true);
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(0);

    await simpanTetapanTempah(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: berbeza() });
    await simpanTetapanTempah(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: berbeza() });
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(1);
  });

  it("returns translated keys per field and stores nothing when validation fails", async () => {
    const hasil = await simpanTetapanTempah(db, {
      organisasiId: ORG,
      aktorId: "pentadbir-a",
      data: { ...tetapanTempahLalai, panjangSlotMinit: 7, jenisSumber: [] },
    });
    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    const kunci = hasil.ralat.map((r) => [r.medan, r.kunci]);
    expect(kunci).toContainEqual(["panjangSlotMinit", "ralat.tempah.tetapan.panjangSlot"]);
    expect(kunci).toContainEqual(["jenisSumber", "ralat.tempah.tetapan.jenis"]);
    expect(await bacaTetapanTempah(db, ORG)).toEqual(tetapanTempahLalai);
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(0);
  });

  it("reports the cross-field rule on the maximum length", async () => {
    const hasil = await simpanTetapanTempah(db, {
      organisasiId: ORG,
      aktorId: "pentadbir-a",
      data: { ...tetapanTempahLalai, panjangSlotMinit: 60, panjangMaksMinit: 90 },
    });
    expect(hasil).toEqual({
      ok: false,
      ralat: [{ medan: "panjangMaksMinit", kunci: "ralat.tempah.tetapan.panjangMaks" }],
    });
  });

  it("refuses staf, pengguna and non-members with RalatAkses and changes nothing", async () => {
    for (const aktorId of ["staf-a", "pengguna-a", "pentadbir-b", "tidak-wujud"]) {
      await expect(simpanTetapanTempah(db, { organisasiId: ORG, aktorId, data: berbeza() })).rejects.toBeInstanceOf(
        RalatAkses,
      );
    }
    expect(await bacaTetapanTempah(db, ORG)).toEqual(tetapanTempahLalai);
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(0);
  });

  it("keeps organisations apart", async () => {
    await simpanTetapanTempah(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: berbeza() });
    expect(await bacaTetapanTempah(db, LAIN)).toEqual(tetapanTempahLalai);
    expect(await senaraiAudit(db, LAIN, 10)).toHaveLength(0);
  });
});

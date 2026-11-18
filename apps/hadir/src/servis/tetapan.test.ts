import type { Peranan } from "@rangka/teras";
import { RalatAkses, senaraiAudit, skema } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { sesiHadir, tetapanHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { kunciRalatTetapanHadir, type TetapanHadir, tetapanHadirLalai } from "../tetapan/skema";
import { bacaTetapanHadir, simpanTetapanHadir } from "./tetapan";

const ORG = "org-a";
const LAIN = "org-b";
const ASAS = new Date(Date.UTC(2030, 0, 1));

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;

async function buatOrg(id: string) {
  await db.insert(skema.organisasi).values({ id, slug: `slug-${id}`, nama: `Organisasi ${id}` });
}

async function buatAhli(org: string, id: string, peranan: Peranan) {
  await db.insert(skema.pengguna).values({
    id,
    name: `Pengguna ${id}`,
    email: `${id}@contoh.test`,
    emailVerified: false,
    createdAt: ASAS,
    updatedAt: ASAS,
  });
  await db.insert(skema.ahli).values({ organisasi_id: org, pengguna_id: id, peranan });
}

/** A sesi row written directly (the sesi service comes later). Values only need to satisfy the CHECKs. */
async function buatSesi(org: string, id: string, jenis: string, pembuka: string) {
  await db.insert(sesiHadir).values({
    id,
    organisasi_id: org,
    tajuk: `Sesi ${id}`,
    jenis,
    pembuka_id: pembuka,
    mula: ASAS.getTime(),
    panjang_minit: 1,
    status: "dibuka",
    tamat: null,
    panjang_kod: 1,
    saat_putaran: 1,
    grace: 0,
    had_salah: 1,
    saat_kunci: 1,
    lewat_minit: 0,
  });
}

async function tulisMentah(org: string, data: unknown) {
  await db
    .insert(tetapanHadir)
    .values({ organisasi_id: org, data: data as Record<string, unknown>, dikemas_kini_pada: ASAS.getTime() });
}

/** Settings that differ from the defaults whatever the defaults are: one more type. */
function denganJenisTambahan(): TetapanHadir {
  const asas = structuredClone(tetapanHadirLalai);
  const ada = new Set(asas.jenisSesi.map((j) => j.kunci));
  let kunci = "tambahan";
  for (let n = 2; ada.has(kunci); n++) kunci = `tambahan-${n}`;
  return { ...asas, jenisSesi: [...asas.jenisSesi, { kunci, label: { ms: "Tambahan", en: "Extra" } }] };
}

/** The defaults without their first type. */
function tanpaJenisPertama(): TetapanHadir {
  const asas = structuredClone(tetapanHadirLalai);
  return { ...asas, jenisSesi: asas.jenisSesi.slice(1) };
}

beforeEach(async () => {
  db = await dbUjianHadir();
  await buatOrg(ORG);
  await buatOrg(LAIN);
  await buatAhli(ORG, "pentadbir-a", "pentadbir");
  await buatAhli(ORG, "staf-a", "staf");
  await buatAhli(ORG, "pengguna-a", "pengguna");
  await buatAhli(LAIN, "pentadbir-b", "pentadbir");
});

describe("bacaTetapanHadir", () => {
  it("returns the defaults when the organisation has no row", async () => {
    expect(await bacaTetapanHadir(db, ORG)).toEqual(tetapanHadirLalai);
  });

  it("returns a copy, so callers cannot change the defaults", async () => {
    const a = await bacaTetapanHadir(db, ORG);
    a.jenisSesi.pop();
    expect(await bacaTetapanHadir(db, ORG)).toEqual(tetapanHadirLalai);
  });

  it("returns the stored settings", async () => {
    const simpan = denganJenisTambahan();
    await tulisMentah(ORG, simpan);
    expect(await bacaTetapanHadir(db, ORG)).toEqual(simpan);
  });

  it("fills keys missing from a stored row with the defaults", async () => {
    const jenisSesi = denganJenisTambahan().jenisSesi;
    await tulisMentah(ORG, { jenisSesi });
    expect(await bacaTetapanHadir(db, ORG)).toEqual({ ...tetapanHadirLalai, jenisSesi });
  });

  it("falls back to the defaults when the stored object breaks a rule", async () => {
    await tulisMentah(ORG, { ...tetapanHadirLalai, grace: 2, jenisSesi: [] });
    expect(await bacaTetapanHadir(db, ORG)).toEqual(tetapanHadirLalai);
  });

  it("falls back to the defaults when the stored value is not an object", async () => {
    await tulisMentah(ORG, "bukan objek");
    expect(await bacaTetapanHadir(db, ORG)).toEqual(tetapanHadirLalai);
  });

  it("reads only the row of the requested organisation", async () => {
    await tulisMentah(LAIN, denganJenisTambahan());
    expect(await bacaTetapanHadir(db, ORG)).toEqual(tetapanHadirLalai);
  });
});

describe("simpanTetapanHadir", () => {
  it("lets a pentadbir save, persists the value and appends one audit entry", async () => {
    const baharu = denganJenisTambahan();
    const hasil = await simpanTetapanHadir(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: baharu });

    expect(hasil).toEqual({ ok: true, tetapan: baharu });
    expect(await bacaTetapanHadir(db, ORG)).toEqual(baharu);

    const log = await senaraiAudit(db, ORG, 10);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      organisasi_id: ORG,
      aktor_id: "pentadbir-a",
      tindakan: "tetapan.hadir.simpan",
      sasaran: "tetapan.hadir",
    });
    expect(log[0]?.butiran).toMatchObject({
      kunciDiubah: ["jenisSesi"],
      daripada: { jenisSesi: tetapanHadirLalai.jenisSesi },
      kepada: { jenisSesi: baharu.jenisSesi },
    });
  });

  it("writes no row and no audit entry when nothing changed", async () => {
    const hasil = await simpanTetapanHadir(db, {
      organisasiId: ORG,
      aktorId: "pentadbir-a",
      data: structuredClone(tetapanHadirLalai),
    });
    expect(hasil.ok).toBe(true);
    expect(await db.select().from(tetapanHadir)).toHaveLength(0);
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(0);

    await simpanTetapanHadir(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: denganJenisTambahan() });
    await simpanTetapanHadir(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: denganJenisTambahan() });
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(1);
  });

  it("returns keys per field and stores nothing when validation fails", async () => {
    const hasil = await simpanTetapanHadir(db, {
      organisasiId: ORG,
      aktorId: "pentadbir-a",
      data: { ...tetapanHadirLalai, grace: 2, jenisSesi: [] },
    });
    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    const pasangan = hasil.ralat.map((r) => [r.medan, r.kunci]);
    expect(pasangan).toContainEqual(["grace", kunciRalatTetapanHadir.grace]);
    expect(pasangan).toContainEqual(["jenisSesi", kunciRalatTetapanHadir.jenis]);
    expect(await db.select().from(tetapanHadir)).toHaveLength(0);
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(0);
  });

  it("refuses staf, pengguna and non-members with RalatAkses and changes nothing", async () => {
    for (const aktorId of ["staf-a", "pengguna-a", "pentadbir-b", "tidak-wujud"]) {
      await expect(
        simpanTetapanHadir(db, { organisasiId: ORG, aktorId, data: denganJenisTambahan() }),
      ).rejects.toBeInstanceOf(RalatAkses);
    }
    expect(await db.select().from(tetapanHadir)).toHaveLength(0);
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(0);
  });

  it("refuses removing a type that a sesi uses and writes nothing", async () => {
    const pertama = tetapanHadirLalai.jenisSesi[0];
    expect(pertama).toBeDefined();
    if (pertama === undefined) return;
    await buatSesi(ORG, "sesi-1", pertama.kunci, "staf-a");

    const hasil = await simpanTetapanHadir(db, {
      organisasiId: ORG,
      aktorId: "pentadbir-a",
      data: tanpaJenisPertama(),
    });
    expect(hasil).toEqual({
      ok: false,
      ralat: [
        {
          medan: "jenisSesi",
          kunci: kunciRalatTetapanHadir.jenisDiguna,
          nilai: { kunci: pertama.kunci, labelMs: pertama.label.ms, labelEn: pertama.label.en },
        },
      ],
    });
    expect(await bacaTetapanHadir(db, ORG)).toEqual(tetapanHadirLalai);
    expect(await db.select().from(tetapanHadir)).toHaveLength(0);
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(0);
  });

  it("allows removing an unused type, even one that another organisation uses", async () => {
    const pertama = tetapanHadirLalai.jenisSesi[0];
    if (pertama === undefined) throw new Error("defaults hold no type");
    await buatSesi(LAIN, "sesi-lain", pertama.kunci, "pentadbir-b");

    const tanpa = tanpaJenisPertama();
    const hasil = await simpanTetapanHadir(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: tanpa });
    expect(hasil).toEqual({ ok: true, tetapan: tanpa });
    expect(await bacaTetapanHadir(db, ORG)).toEqual(tanpa);
    expect(await senaraiAudit(db, ORG, 10)).toHaveLength(1);
  });

  it("keeps organisations apart", async () => {
    await simpanTetapanHadir(db, { organisasiId: ORG, aktorId: "pentadbir-a", data: denganJenisTambahan() });
    expect(await bacaTetapanHadir(db, LAIN)).toEqual(tetapanHadirLalai);
    expect(await senaraiAudit(db, LAIN, 10)).toHaveLength(0);
    expect(await db.select().from(tetapanHadir)).toHaveLength(1);
  });
});

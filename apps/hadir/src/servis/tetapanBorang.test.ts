// What the Hadir settings screen's server action does, below the Next layer (R3, R10, R12): the role is checked first,
// the form body is parsed, the existing service runs, and the result is plain data. Values come from the loaded config
// and the fixtures; no default number is asserted.

import { RalatAkses, senaraiAudit } from "@rangka/teras/pelayan";
import { beforeEach, describe, expect, it } from "vitest";
import { tetapanHadir } from "../db/skema";
import { dbUjianHadir } from "../db/ujian";
import { hadTetapanHadir, tetapanBorang } from "../konfig";
import { kunciAngkaHadir, kunciRalatTetapanHadir, type TetapanHadir, tetapanHadirLalai } from "../tetapan/skema";
import { type DuaOrganisasi, masukkanSesi, sediakanDuaOrganisasi } from "../ujian/fixture";
import { bacaTetapanHadir } from "./tetapan";
import { bacaTetapanHadirUntukSkrin, simpanTetapanHadirDariBorang } from "./tetapanBorang";

const MASA_HAD = 30_000;
const SEKARANG = new Date(Date.UTC(2030, 5, 1, 8, 0, 0));
const had = { panjangLabelJenisMaks: 40, bilJenisMaks: 10 };
const TIADA_AKSES = { ok: false, ralat: [{ medan: "umum", kunci: "ralat.tiadaAkses" }] };

type Db = Awaited<ReturnType<typeof dbUjianHadir>>;
let db: Db;
let o: DuaOrganisasi;

beforeEach(async () => {
  db = await dbUjianHadir();
  o = await sediakanDuaOrganisasi(db);
});

/** The body a browser sends for these settings (strings, like a form), with `ganti` applied. */
function badan(t: TetapanHadir = tetapanHadirLalai, ganti: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ...Object.fromEntries(kunciAngkaHadir.map((n) => [n, String(t[n])])),
    grace: String(t.grace),
    peranJangkaan: t.peranJangkaan,
    jenisKunci: t.jenisSesi.map((j) => j.kunci),
    jenisMs: t.jenisSesi.map((j) => j.label.ms),
    jenisEn: t.jenisSesi.map((j) => j.label.en),
    ...ganti,
  };
}

const simpan = (aktorId: string, mentah: unknown = badan()) =>
  simpanTetapanHadirDariBorang(db, { organisasiId: o.a.id, aktorId, mentah, had, sekarang: SEKARANG });
const log = (org = o.a.id) => senaraiAudit(db, org, 20);
const bilBaris = async () => (await db.select().from(tetapanHadir)).length;

/** A value inside the bounds that differs from the current one, whatever the bounds are. */
function lainDaripada(nama: (typeof kunciAngkaHadir)[number]): number {
  const semasa = tetapanHadirLalai[nama];
  return semasa + 1 <= hadTetapanHadir[nama].maks ? semasa + 1 : semasa - 1;
}

describe("access: only a pentadbir saves or reads settings", { timeout: MASA_HAD }, () => {
  it("staf, pengguna and non-members get only the access key, and nothing is written", async () => {
    const orang = [o.a.staf, o.a.pengguna[0], o.b.pentadbir, o.luar, "tidak-wujud"];
    const mentah = badan(tetapanHadirLalai, { saatDenyut: String(lainDaripada("saatDenyut")) });
    for (const aktorId of orang) expect(await simpan(aktorId, mentah)).toEqual(TIADA_AKSES);
    expect(await bilBaris()).toBe(0);
    expect(await log()).toHaveLength(0);
  });

  it("a role without access learns nothing from field errors either", async () => {
    const rosak = badan(tetapanHadirLalai, {
      panjangKod: "x",
      grace: "9",
      peranJangkaan: [],
      jenisMs: ["x".repeat(99)],
    });
    expect(await simpan(o.a.staf, rosak)).toEqual(TIADA_AKSES);
    expect(await simpan(o.a.pengguna[1], rosak)).toEqual(TIADA_AKSES);
    expect(await simpan(o.a.staf, null)).toEqual(TIADA_AKSES);
  });

  it("the screen read is refused with RalatAkses for anyone but a pentadbir of this organisation", async () => {
    for (const aktorId of [o.a.staf, o.a.pengguna[0], o.b.pentadbir, o.luar]) {
      await expect(bacaTetapanHadirUntukSkrin(db, { organisasiId: o.a.id, aktorId })).rejects.toBeInstanceOf(
        RalatAkses,
      );
    }
  });
});

describe("bacaTetapanHadirUntukSkrin", { timeout: MASA_HAD }, () => {
  it("gives the stored settings, the bounds of the config and the form limits in one call", async () => {
    const hasil = await bacaTetapanHadirUntukSkrin(db, { organisasiId: o.a.id, aktorId: o.a.pentadbir });
    expect(hasil.tetapan).toEqual(tetapanHadirLalai);
    expect(hasil.julat).toEqual(hadTetapanHadir);
    expect(hasil.hadBorang).toEqual({
      panjangLabelJenisMaks: tetapanBorang.panjangLabelJenisMaks,
      bilJenisMaks: tetapanBorang.bilJenisMaks,
    });

    const nombor = lainDaripada("saatDenyut");
    await simpan(o.a.pentadbir, badan(tetapanHadirLalai, { saatDenyut: String(nombor) }));
    const lepas = await bacaTetapanHadirUntukSkrin(db, { organisasiId: o.a.id, aktorId: o.a.pentadbir });
    expect(lepas.tetapan.saatDenyut).toBe(nombor);
  });
});

describe("simpanTetapanHadirDariBorang", { timeout: MASA_HAD }, () => {
  it("saves a changed number from text, returns the saved settings and writes one audit entry", async () => {
    const baru = lainDaripada("saatPutaran");
    const hasil = await simpan(o.a.pentadbir, badan(tetapanHadirLalai, { saatPutaran: ` ${baru} ` }));

    expect(hasil).toEqual({ ok: true, tetapan: { ...tetapanHadirLalai, saatPutaran: baru } });
    expect(await bacaTetapanHadir(db, o.a.id)).toEqual({ ...tetapanHadirLalai, saatPutaran: baru });
    const entri = (await log()).filter((r) => r.tindakan === "tetapan.hadir.simpan");
    expect(entri).toHaveLength(1);
    expect(entri[0]).toMatchObject({ aktor_id: o.a.pentadbir, organisasi_id: o.a.id });
    expect(entri[0]?.butiran).toMatchObject({ kunciDiubah: ["saatPutaran"] });
    // The other organisation keeps the defaults and has no audit entry.
    expect(await bacaTetapanHadir(db, o.b.id)).toEqual(tetapanHadirLalai);
    expect(await log(o.b.id)).toHaveLength(0);
  });

  it("changes grace and the expected roles from their form values", async () => {
    const grace = tetapanHadirLalai.grace === 1 ? 0 : 1;
    const hasil = await simpan(
      o.a.pentadbir,
      badan(tetapanHadirLalai, { grace: String(grace), peranJangkaan: ["staf", "pengguna"] }),
    );
    expect(hasil).toMatchObject({ ok: true, tetapan: { grace, peranJangkaan: ["staf", "pengguna"] } });
  });

  it("saving the form as it was writes no row and no audit entry", async () => {
    expect((await simpan(o.a.pentadbir)).ok).toBe(true);
    expect(await bilBaris()).toBe(0);
    expect(await log()).toHaveLength(0);

    await simpan(o.a.pentadbir, badan(tetapanHadirLalai, { saatDenyut: String(lainDaripada("saatDenyut")) }));
    const sebelum = (await log()).length;
    await simpan(o.a.pentadbir, badan(tetapanHadirLalai, { saatDenyut: String(lainDaripada("saatDenyut")) }));
    expect(await log()).toHaveLength(sebelum);
  });

  it("invalid values come back as errors under their own field, each once, and nothing is saved", async () => {
    const hasil = await simpan(
      o.a.pentadbir,
      badan(tetapanHadirLalai, {
        hadSalah: "x",
        lewatMinit: "-1",
        saatKunci: String(hadTetapanHadir.saatKunci.maks + 1),
        grace: "9",
        peranJangkaan: [],
      }),
    );
    expect(hasil.ok).toBe(false);
    const ralat = hasil.ok ? [] : hasil.ralat;
    const tanda = ralat.map((r) => `${r.medan}|${r.kunci}`);
    expect(new Set(tanda).size).toBe(tanda.length);
    expect([...tanda].sort()).toEqual(
      [
        `hadSalah|${kunciRalatTetapanHadir.hadSalah}`,
        `lewatMinit|${kunciRalatTetapanHadir.lewatMinit}`,
        `saatKunci|${kunciRalatTetapanHadir.saatKunci}`,
        `grace|${kunciRalatTetapanHadir.grace}`,
        `peranJangkaan|${kunciRalatTetapanHadir.peranan}`,
      ].sort(),
    );
    expect(await bilBaris()).toBe(0);
    expect(await log()).toHaveLength(0);
  });

  it("form-limit errors and the schema's findings come together, an empty label only once", async () => {
    const panjang = "x".repeat(had.panjangLabelJenisMaks + 1);
    const hasil = await simpan(
      o.a.pentadbir,
      badan(tetapanHadirLalai, {
        jenisKunci: ["jenis-a", "jenis-b"],
        jenisMs: [panjang, "Jenis B"],
        jenisEn: ["Type A", ""],
        hadSalah: "z",
      }),
    );
    expect(hasil).toEqual({
      ok: false,
      ralat: [
        {
          medan: "jenisSesi.0.label.ms",
          kunci: kunciRalatTetapanHadir.labelPanjang,
          nilai: { had: had.panjangLabelJenisMaks },
        },
        { medan: "jenisSesi.1.label.en", kunci: kunciRalatTetapanHadir.labelKosong },
        { medan: "hadSalah", kunci: kunciRalatTetapanHadir.hadSalah },
      ],
    });
    expect(await bilBaris()).toBe(0);
  });

  it("too many rows is an error on the list and nothing is saved", async () => {
    const banyak = Array.from({ length: had.bilJenisMaks + 1 }, (_, i) => `Jenis ${i}`);
    const hasil = await simpan(
      o.a.pentadbir,
      badan(tetapanHadirLalai, { jenisKunci: [], jenisMs: banyak, jenisEn: banyak }),
    );
    expect(hasil).toEqual({
      ok: false,
      ralat: [{ medan: "jenisSesi", kunci: kunciRalatTetapanHadir.jenisBanyak, nilai: { had: had.bilJenisMaks } }],
    });
    expect(await bilBaris()).toBe(0);
  });

  it("a new type row gets a unique slug key, which the result carries back", async () => {
    const [pertama] = tetapanHadirLalai.jenisSesi;
    if (pertama === undefined) throw new Error("defaults hold no type");
    const kunciAsal = tetapanHadirLalai.jenisSesi.map((j) => j.kunci);
    const msAsal = tetapanHadirLalai.jenisSesi.map((j) => j.label.ms);
    const enAsal = tetapanHadirLalai.jenisSesi.map((j) => j.label.en);
    const hasil = await simpan(
      o.a.pentadbir,
      badan(tetapanHadirLalai, {
        jenisKunci: [...kunciAsal, "", "", ""],
        jenisMs: [...msAsal, pertama.kunci, "Studio Seni", "Studio Seni"],
        jenisEn: [...enAsal, "Same", "Art Studio", "Art Studio 2"],
      }),
    );
    const kunci = hasil.ok ? hasil.tetapan.jenisSesi.map((j) => j.kunci) : [];
    expect(kunci).toEqual([...kunciAsal, `${pertama.kunci}-2`, "studio-seni", "studio-seni-2"]);
  });

  it("removing a type that a sesi uses is refused with both labels, and nothing is written", async () => {
    const pertama = tetapanHadirLalai.jenisSesi[0];
    if (pertama === undefined) throw new Error("defaults hold no type");
    await masukkanSesi(db, {
      id: "sesi-1",
      organisasiId: o.a.id,
      pembukaId: o.a.staf,
      mula: SEKARANG.getTime(),
      jenis: pertama.kunci,
    });
    const tanpa = tetapanHadirLalai.jenisSesi.slice(1);

    const hasil = await simpan(
      o.a.pentadbir,
      badan(tetapanHadirLalai, {
        jenisKunci: tanpa.map((j) => j.kunci),
        jenisMs: tanpa.map((j) => j.label.ms),
        jenisEn: tanpa.map((j) => j.label.en),
      }),
    );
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
    expect(await bacaTetapanHadir(db, o.a.id)).toEqual(tetapanHadirLalai);
    expect(await bilBaris()).toBe(0);
    expect(await log()).toHaveLength(0);
  });

  it("renaming a type that a sesi uses is allowed, and the sesi keeps its type", async () => {
    const pertama = tetapanHadirLalai.jenisSesi[0];
    if (pertama === undefined) throw new Error("defaults hold no type");
    await masukkanSesi(db, {
      id: "sesi-1",
      organisasiId: o.a.id,
      pembukaId: o.a.staf,
      mula: SEKARANG.getTime(),
      jenis: pertama.kunci,
    });
    const ubah = structuredClone(tetapanHadirLalai.jenisSesi);
    ubah[0] = { kunci: pertama.kunci, label: { ms: "Nama baharu", en: "New name" } };
    const hasil = await simpan(
      o.a.pentadbir,
      badan(tetapanHadirLalai, {
        jenisMs: ubah.map((j) => j.label.ms),
        jenisEn: ubah.map((j) => j.label.en),
      }),
    );
    expect(hasil).toMatchObject({ ok: true, tetapan: { jenisSesi: ubah } });
  });
});
